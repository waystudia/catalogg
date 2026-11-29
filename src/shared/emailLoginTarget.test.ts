import assert from 'node:assert/strict';
import test from 'node:test';
import { getEmailLoginTarget } from './emailLoginTarget';

test('email sign-in stores the server-authorized platform and restaurant sessions separately', () => {
  assert.deepEqual(getEmailLoginTarget('/admin'), { path: '/admin/clients', scope: 'platform-admin' });
  assert.deepEqual(getEmailLoginTarget('/restaurant/activation'), { path: '/restaurant/activation', scope: 'restaurant-admin' });
  assert.deepEqual(getEmailLoginTarget('/mangal/dashboard'), { path: '/mangal/dashboard', scope: 'restaurant-admin' });
  assert.deepEqual(getEmailLoginTarget('/my-cafe/dashboard'), { path: '/my-cafe/dashboard', scope: 'restaurant-admin' });
});

test('email sign-in rejects destinations outside supported server-authorized accounts', () => {
  for (const value of [null, undefined, {}, '', '/profile', '/driver', '/admin/clients', '//evil.test', 'https://evil.test', '/admin?x=1', '/mangal/dashboard/other', '/mangal/dashboard?x=1', '/mangal/dashboard#x', '/-bad/dashboard']) {
    assert.throws(() => getEmailLoginTarget(value));
  }
});
