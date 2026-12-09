import { Platform } from '../types/search';

export type AuthStackParamList = {
  Login: undefined;
};

export type RootStackParamList = {
  Capture: undefined;
  /** Results; `manual` focuses the search box (no scan to wait for). */
  Info: { manual?: boolean } | undefined;
  Player: { url: string; title: string; platform: Platform };
};
