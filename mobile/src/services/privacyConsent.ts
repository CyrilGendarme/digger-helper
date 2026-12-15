/**
 * Privacy consent at first launch, for the stores that require it before the
 * app does anything with personal data or starts a third-party SDK (China's
 * MIIT rules, Samsung Galaxy Store 3.1.7, ONE store / Korean law). Which stores
 * those are comes from the store catalogue (mobile-app-multiplatform-compliance).
 *
 * Elsewhere nothing is asked here: ads consent is Google's form (EU, UK, CH).
 */
import * as SecureStore from 'expo-secure-store';
import { currentStore } from 'mobile-app-multiplatform-compliance';

const STORAGE_KEY = 'privacy_consent';

/**
 * Raise when the privacy policy changes in a way users must accept again
 * (new data, new SDK): everyone is asked again.
 */
export const POLICY_VERSION = '1';

/** Whether this build's store requires consent before use. */
export function consentRequired(): boolean {
  return currentStore().privacy.consentBeforeUse;
}

/** The privacy policy URL for this build's store, if one is configured. */
export function policyUrl(): string | null {
  return currentStore().privacy.policyUrl;
}

/** True when consent is not required, or was given for the current policy version. */
export async function hasConsent(): Promise<boolean> {
  if (!consentRequired()) return true;
  try {
    return (await SecureStore.getItemAsync(STORAGE_KEY)) === POLICY_VERSION;
  } catch (e) {
    console.warn('[privacy] load', e);
    return false;
  }
}

export async function giveConsent(): Promise<void> {
  await SecureStore.setItemAsync(STORAGE_KEY, POLICY_VERSION);
}
