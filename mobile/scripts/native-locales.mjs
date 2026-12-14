#!/usr/bin/env node
/**
 * Writes locales/native.json from src/i18n/locales: the texts the phone's
 * system shows for the app (the iOS camera prompt), one entry per language.
 * app.config.ts reads it for `locales` and the store language list.
 *
 *   npm run i18n:native      after adding or changing a language
 *
 * Node 22.18+ (runs the TypeScript locale files directly).
 */
import { readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'src/i18n/locales');
const out = {};
for (const file of readdirSync(dir).filter((f) => f.endsWith('.ts')).sort()) {
  const code = file.replace(/\.ts$/, '');
  const texts = (await import(pathToFileURL(join(dir, file)).href)).default;
  out[code] = { ios: { NSCameraUsageDescription: texts['native.cameraPermission'] } };
}
writeFileSync(join(root, 'locales/native.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`locales/native.json: ${Object.keys(out).length} languages`);
