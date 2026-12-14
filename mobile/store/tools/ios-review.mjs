#!/usr/bin/env node
/**
 * Submits the newest iOS build to App Review, through the App Store Connect API.
 *
 * EAS Submit uploads builds to App Store Connect but never sends them to review.
 * This script does that last step, so a store build from CI reaches users
 * without a manual click. It is safe to run often: it does nothing when there is
 * no new build, or when a version is already waiting for or in review.
 *
 *   1. finds the newest processed (VALID) build of the app;
 *   2. gets the editable App Store version, or creates it, with the build's
 *      version number, released automatically after approval;
 *   3. attaches the build and sets "What's New";
 *   4. creates a review submission with that version and submits it.
 *
 * Environment:
 *   ASC_KEY_ID, ASC_ISSUER_ID, ASC_PRIVATE_KEY  App Store Connect API key (role App Manager);
 *                                               ASC_PRIVATE_KEY is the .p8 file content.
 *   IOS_BUNDLE_ID   default io.github.cyrilgendarme.diggerhelper (APP_ID in app.config.ts)
 *   WHATS_NEW       release notes, default "Improvements and fixes."
 *   DRY_RUN=1       read only: print what would be done.
 *
 * Node 22+, no dependencies.
 */
import { createSign } from 'node:crypto';

const API = 'https://api.appstoreconnect.apple.com/v1';

/** States in which a version can still take a build and be submitted. */
const EDITABLE = new Set([
  'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY',
]);
/** States in which Apple already has a version: wait for it. */
const BUSY = new Set(['WAITING_FOR_REVIEW', 'IN_REVIEW', 'PENDING_APPLE_RELEASE', 'PROCESSING_FOR_DISTRIBUTION']);

function env(name, fallback) {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (fallback !== undefined) return fallback;
  throw new Error(`${name} is not set`);
}

function base64url(input) {
  return Buffer.from(input).toString('base64url');
}

/** A 15-minute ES256 token for the App Store Connect API. */
function token() {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: env('ASC_KEY_ID'), typ: 'JWT' }));
  const payload = base64url(JSON.stringify({
    iss: env('ASC_ISSUER_ID'), iat: now, exp: now + 15 * 60, aud: 'appstoreconnect-v1',
  }));
  const key = env('ASC_PRIVATE_KEY').replace(/\\n/g, '\n');
  const signature = createSign('SHA256')
    .update(`${header}.${payload}`)
    .sign({ key, dsaEncoding: 'ieee-p1363' });
  return `${header}.${payload}.${base64url(signature)}`;
}

const DRY_RUN = process.env.DRY_RUN === '1';
let auth;

async function asc(method, path, body) {
  if (DRY_RUN && method !== 'GET') {
    console.log(`[dry run] ${method} ${path}`, body ? JSON.stringify(body) : '');
    return { data: { id: 'dry-run' } };
  }
  auth ??= token();
  const res = await fetch(path.startsWith('http') ? path : API + path, {
    method,
    headers: { Authorization: `Bearer ${auth}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return {};
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = (json.errors ?? []).map((e) => e.detail ?? e.title).join('; ');
    throw new Error(`${method} ${path} failed (${res.status}): ${detail}`);
  }
  return json;
}

const stateOf = (version) => version.attributes.appVersionState ?? version.attributes.appStoreState;

async function main() {
  const bundleId = env('IOS_BUNDLE_ID', 'io.github.cyrilgendarme.diggerhelper');
  const whatsNew = env('WHATS_NEW', 'Improvements and fixes.');

  const apps = await asc('GET', `/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&limit=1`);
  const app = apps.data[0];
  if (!app) throw new Error(`no app with bundle id ${bundleId} in App Store Connect`);

  const builds = await asc(
    'GET',
    `/builds?filter[app]=${app.id}&filter[processingState]=VALID&filter[expired]=false`
      + '&sort=-uploadedDate&limit=1&include=preReleaseVersion',
  );
  const build = builds.data[0];
  if (!build) return console.log('No processed build yet: nothing to do.');
  const versionString = builds.included?.find((i) => i.type === 'preReleaseVersions')?.attributes.version;
  if (!versionString) throw new Error(`build ${build.id} has no version number`);
  console.log(`Newest build: ${versionString} (${build.attributes.version})`);

  const attached = await asc('GET', `/builds/${build.id}/appStoreVersion`);
  if (attached.data && !EDITABLE.has(stateOf(attached.data))) {
    return console.log(`Build already used by version ${attached.data.attributes.versionString} (${stateOf(attached.data)}): nothing to do.`);
  }

  const versions = await asc('GET', `/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=20`);
  const busy = versions.data.find((v) => BUSY.has(stateOf(v)));
  if (busy) {
    return console.log(`Version ${busy.attributes.versionString} is ${stateOf(busy)}: try again later.`);
  }
  if (versions.data.some((v) => v.attributes.versionString === versionString && !EDITABLE.has(stateOf(v)))) {
    return console.log(`Version ${versionString} is already released: nothing to do.`);
  }

  let version = versions.data.find((v) => EDITABLE.has(stateOf(v)));
  if (version) {
    if (version.attributes.versionString !== versionString) {
      console.log(`Renaming version ${version.attributes.versionString} to ${versionString}`);
      await asc('PATCH', `/appStoreVersions/${version.id}`, {
        data: { type: 'appStoreVersions', id: version.id, attributes: { versionString } },
      });
    }
  } else {
    console.log(`Creating version ${versionString}`);
    version = (await asc('POST', '/appStoreVersions', {
      data: {
        type: 'appStoreVersions',
        attributes: { platform: 'IOS', versionString, releaseType: 'AFTER_APPROVAL' },
        relationships: { app: { data: { type: 'apps', id: app.id } } },
      },
    })).data;
  }

  console.log(`Attaching build ${build.attributes.version}`);
  await asc('PATCH', `/appStoreVersions/${version.id}/relationships/build`, {
    data: { type: 'builds', id: build.id },
  });

  // "What's New" does not exist for the first version: a failure is only a warning.
  const localizations = DRY_RUN && version.id === 'dry-run'
    ? { data: [] }
    : await asc('GET', `/appStoreVersions/${version.id}/appStoreVersionLocalizations`);
  for (const loc of localizations.data) {
    try {
      await asc('PATCH', `/appStoreVersionLocalizations/${loc.id}`, {
        data: { type: 'appStoreVersionLocalizations', id: loc.id, attributes: { whatsNew } },
      });
    } catch (e) {
      console.warn(`What's New (${loc.attributes.locale}) not set: ${e.message}`);
    }
  }

  // An unsubmitted review submission is reused; Apple allows one per platform.
  const open = await asc(
    'GET',
    `/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&filter[state]=READY_FOR_REVIEW&limit=1`,
  );
  const submission = open.data[0] ?? (await asc('POST', '/reviewSubmissions', {
    data: {
      type: 'reviewSubmissions',
      attributes: { platform: 'IOS' },
      relationships: { app: { data: { type: 'apps', id: app.id } } },
    },
  })).data;

  await asc('POST', '/reviewSubmissionItems', {
    data: {
      type: 'reviewSubmissionItems',
      relationships: {
        reviewSubmission: { data: { type: 'reviewSubmissions', id: submission.id } },
        appStoreVersion: { data: { type: 'appStoreVersions', id: version.id } },
      },
    },
  });
  await asc('PATCH', `/reviewSubmissions/${submission.id}`, {
    data: { type: 'reviewSubmissions', id: submission.id, attributes: { submitted: true } },
  });
  console.log(`Version ${versionString} submitted for App Review; it is released when approved.`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
