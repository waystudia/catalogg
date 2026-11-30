import records from '../data/chechnyaPlaces.json';

// Белхи reference: decree 236 (cities/districts), decree 219 (villages).
// https://base.garant.ru/409562991/89300effb84a59912210b23abe10a68f/
// https://vesti095.ru/wp-content/uploads/2025/10/219.pdf
// Geographic names only. This directory does not grant delivery coverage.
export const placeDirectory = records;
export const normalizePlaceQuery = (value: string) => value.toLocaleLowerCase('ru-RU')
  .replace(/ё/g, 'е').replace(/[\s‐‑–—-]+/g, ' ').trim();

export function searchPlaces(query: string, extras: readonly string[] = [], includeDistricts = false) {
  const key = normalizePlaceQuery(query);
  const options = records.filter((record) => includeDistricts || record.type !== 'district')
    .map((record) => ({ value: record.name, detail: record.district || (record.type === 'district' ? 'Район' : 'Чеченская Республика') }));
  const known = new Set(options.map((option) => normalizePlaceQuery(option.value)));
  for (const value of extras) {
    const trimmed = value.trim();
    if (trimmed && !known.has(normalizePlaceQuery(trimmed))) {
      options.push({ value: trimmed, detail: 'Из справочника платформы' });
      known.add(normalizePlaceQuery(trimmed));
    }
  }
  return options.filter((option) => !key || normalizePlaceQuery(`${option.value} ${option.detail}`).includes(key))
    .sort((left, right) => Number(normalizePlaceQuery(right.value).startsWith(key)) - Number(normalizePlaceQuery(left.value).startsWith(key)) || left.value.localeCompare(right.value, 'ru-RU'))
    .slice(0, 16);
}
