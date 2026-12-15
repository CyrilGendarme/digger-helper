import { currentStore } from 'mobile-app-multiplatform-compliance';

export const POPURI_URL = 'https://www.popuri.fm';

/**
 * "More apps": the developer page in the store this build is for
 * (store-compliance.json › listing › <store> › developer), else popuri.fm.
 * Never another store's page: several stores forbid steering users elsewhere.
 */
export function moreAppsUrl(): string {
  return currentStore().links.developer ?? POPURI_URL;
}
