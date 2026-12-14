import { Platform } from '../types/search';
import type { KeyKind } from '../utils/apiKeys';

export type RootStackParamList = {
  Capture: undefined;
  /** Results; `manual` focuses the search box (no scan to wait for). */
  Info: { manual?: boolean } | undefined;
  Player: { url: string; title: string; platform: Platform };
  /** `scanned`: a key read by ScanKey, put in its field for checking. */
  Settings: { scanned?: { kind: KeyKind; value: string } } | undefined;
  ScanKey: { kind: KeyKind };
  About: undefined;
  Language: undefined;
};
