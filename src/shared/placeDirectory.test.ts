import assert from 'node:assert/strict';
import test from 'node:test';
import { placeDirectory, searchPlaces } from './placeDirectory';

test('includes the Белхи cities, districts and villages without declaring service coverage', () => {
  assert.equal(placeDirectory.length, 388);
  assert.equal(placeDirectory.filter((place) => place.type === 'village').length, 362);
  assert.deepEqual(searchPlaces('цоци юрт'), [{ value: 'Цоци-Юрт', detail: 'Курчалоевский район' }]);
  assert.equal(searchPlaces('курчалоевский район').some((place) => place.value === 'Курчалоевский район'), false);
  assert.equal(searchPlaces('курчалоевский район', [], true).some((place) => place.value === 'Курчалоевский район'), true);
});

test('keeps custom names and limits suggestions with case and whitespace normalization', () => {
  assert.ok(searchPlaces('  НОВОЕ  ', ['Новое место']).some((place) => place.value === 'Новое место'));
  assert.equal(searchPlaces('нет такого населенного пункта').length, 0);
  assert.ok(searchPlaces('').length <= 16);
  assert.equal(searchPlaces('Цоци', ['Цоци-Юрт', 'цоци юрт']).length, 1);
});
