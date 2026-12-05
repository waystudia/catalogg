import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateDemoRegistration } from '../../supabase/functions/_shared/partnerDemo.ts';
const input = (overrides = {}) => ({ kind: 'courier', applicantName: 'Тестовый Курьер', applicantPhone: '+70000000030', applicantEmail: 'demo@example.com', password: 'SafeTest1234', acceptedTerms: true, details: { city: 'Грозный', workAreas: ['Аргун'], vehicleType: 'Легковой', vehicleBrand: 'Тест', vehicleModel: 'QA', carNumber: 'ТЕСТ', carRegion: '95' }, ...overrides });
test('valid registration preserves contact and private geography without granting working access', () => {
  assert.equal(validateDemoRegistration(input()), null);
  assert.equal(validateDemoRegistration(input({kind: 'admin', details: {city: 'Грозный', businessName: 'Тест'}})), 'Выберите направление.');

});
test('rejects missing consent, invalid credentials, role and malformed details', () => {
  for (const fields of [{ acceptedTerms: false }, { acceptedTerms: 'true' }, { password: '1234567' }, { password: 'a'.repeat(73) }, { kind: 'admin' }, { applicantEmail: 'bad' }, { applicantPhone: '1' }, { applicantName: 'ab' }, { details: [] }, { details: null }, { details: {} }]) assert.ok(validateDemoRegistration(input(fields)), JSON.stringify(fields));
  assert.equal(validateDemoRegistration(input({ password: '12345678' })), null);
  assert.equal(validateDemoRegistration(input({ password: 'a'.repeat(72) })), null);
});
test('business registration requires a name and accepts restaurant and shop', () => {
  assert.ok(validateDemoRegistration(input({ kind: 'shop' })));
  const business = input({ kind: 'shop', details: { city: 'Аргун', businessName: 'Тестовый магазин' } });
  assert.equal(validateDemoRegistration(business), null);
});
