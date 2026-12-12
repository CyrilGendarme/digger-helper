import { searchStatus, type SearchState } from '../src/utils/searchStatus';

const base: SearchState = {
  query: 'TRU 123',
  discogsLoading: false,
  discogsError: null,
  discogsCount: 0,
  mediaLoading: false,
  mediaError: null,
  mediaCount: 0,
};

describe('searchStatus', () => {
  it('reports reading the label before anything else', () => {
    expect(searchStatus({ ...base, reading: true, discogsLoading: true })).toEqual({
      message: 'Reading the label…',
      tone: 'busy',
    });
  });

  it('asks for input when there is nothing to search', () => {
    expect(searchStatus({ ...base, query: '  ' }).tone).toBe('normal');
    expect(searchStatus({ ...base, query: '', nothingRead: true })).toEqual({
      message: 'No text found. Type the catalog number above.',
      tone: 'warning',
    });
    expect(searchStatus({ ...base, query: '', readError: 'OCR request failed (502): Backend unreachable' })).toEqual({
      message: 'OCR failed: OCR request failed (502): Backend unreachable · Type the catalog number above.',
      tone: 'danger',
    });
  });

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
    expect(searchStatus(base).tone).toBe('warning');
    expect(searchStatus(base).message).toMatch(/^Nothing found/);
  });

  it('title + artist: prompts name both fields', () => {
    const ta = { ...base, titleArtist: true };
    expect(searchStatus({ ...ta, reading: true }).message).toBe('Reading the sleeve…');
    expect(searchStatus({ ...ta, query: '' }).message).toBe('Type the album title and artist.');
    expect(searchStatus({ ...ta, query: '', nothingRead: true }).message).toBe(
      'No text found. Type the title and artist above.',
    );
  });

  it('YouTube only: says the record is not on Discogs', () => {
    const yt = { ...base, titleArtist: true, youtubeOnly: true };
    expect(searchStatus({ ...yt, mediaLoading: true })).toEqual({
      message: 'Not on Discogs. Searching YouTube…',
      tone: 'busy',
    });
    expect(searchStatus({ ...yt, mediaCount: 1 }).message).toBe('Not on Discogs. 1 YouTube link.');
    expect(searchStatus(yt).tone).toBe('warning');
    expect(searchStatus({ ...yt, mediaError: 'x' }).tone).toBe('danger');
  });
});
