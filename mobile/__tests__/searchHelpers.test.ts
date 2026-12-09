import { looksLikeCatalogRef } from '../src/utils/catalog';
import { suggestionsFor } from '../src/utils/suggestions';

describe('looksLikeCatalogRef', () => {
  it.each(['TRU123', 'SHVL 804', 'K7-001', 'BBE120CLP', 'mos-034', 'WARP LP12'])('%s is a catalog number', (t) => {
    expect(looksLikeCatalogRef(t)).toBe(true);
  });

  it.each(['Quantic', 'Quantic Mango', '1973', 'AB', 'The Dark Side 2', 'A1 B2 C3', ''])(
    '%s is not',
    (t) => {
      expect(looksLikeCatalogRef(t)).toBe(false);
    },
  );
});

describe('suggestionsFor', () => {
  it('offers other readings, skipping the current query', () => {
    expect(suggestionsFor(['TRU 123', 'TRU 128', 'TRV 123'], 'TRU 123')).toEqual(['TRU 128', 'TRV 123']);
  });

  it('treats spellings that differ only by case or separators as the same', () => {
    expect(suggestionsFor(['TRU-123', 'tru 123', 'TRU 128'], 'TRU123')).toEqual(['TRU 128']);
  });

  it('caps the number of suggestions and skips blanks', () => {
    expect(suggestionsFor(['', 'A1', 'B2', 'C3', 'D4'], '', 2)).toEqual(['A1', 'B2']);
  });
});
