import { searchStatus, type SearchState } from '../src/utils/searchStatus';

const base: SearchState = {
  discogsLoading: false,
  discogsError: null,
  discogsCount: 0,
  mediaLoading: false,
  mediaError: null,
  mediaCount: 0,
};

describe('searchStatus', () => {
  it('reports the Discogs step first while it runs', () => {
    expect(searchStatus({ ...base, discogsLoading: true, mediaLoading: true })).toEqual({
      message: 'Looking up Discogs…',
      tone: 'busy',
    });
  });

  it('reports the media step once Discogs is done', () => {
    expect(searchStatus({ ...base, mediaLoading: true }).tone).toBe('busy');
    expect(searchStatus({ ...base, mediaLoading: true }).message).toMatch(/YouTube/);
  });

  it('summarises results with correct plurals', () => {
    expect(searchStatus({ ...base, discogsCount: 1, mediaCount: 3 })).toEqual({
      message: 'Ready. 1 release · 3 links.',
      tone: 'success',
    });
  });

  it('warns when one step failed', () => {
    expect(searchStatus({ ...base, discogsError: 'x', mediaCount: 2 })).toEqual({
      message: '0 releases · 2 links. Discogs failed.',
      tone: 'warning',
    });
  });

  it('is a danger when both steps failed', () => {
    expect(searchStatus({ ...base, discogsError: 'x', mediaError: 'y' }).tone).toBe('danger');
  });

  it('warns when nothing was found', () => {
    expect(searchStatus(base)).toEqual({ message: 'Nothing found.', tone: 'warning' });
  });
});
