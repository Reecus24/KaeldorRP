import { de } from './i18n';
import { money, money2, gameDuration, timeMode } from './helpers';

test('German display text and format parameters preserve unknown content', () => {
    expect(de('Save')).toBe('Speichern');
    expect(de('Next milestone: My own title')).toBe('Nächster Meilenstein: My own title');
    expect(de('Next milestone: Save')).toBe('Nächster Meilenstein: Save');
    expect(de('Requires Heilkunde level 4.')).toBe('Benötigt Heilkunde auf Stufe 4.');
    expect(de('  Save ')).toBe('  Speichern ');
    expect(de('Unlisted custom title')).toBe('Unlisted custom title');
    expect(de(null)).toBeNull();
    expect(de(false)).toBe(false);
});

test('German number formatting is display only and keeps small clock scales', () => {
    expect(money(12345)).toBe('¤ 12.345');
    expect(money2(1234.5)).toBe('¤ 1.234,50');
    expect(gameDuration(90)).toBe('1,5 Spielstunden');
    expect(timeMode(0.00001).label).toBe('LANGSAM ×0,00001');
});
