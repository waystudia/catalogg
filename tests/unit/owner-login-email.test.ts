import { describe, expect, it, vi } from 'vitest';
import { sendOwnerLoginEmail } from '../../supabase/functions/create-client/ownerLoginEmail';
import { getNavigationScope } from '../../src/shared/navigationScope';
import { routeCanBeResumed } from '../../src/shared/pwaSession';

describe('restaurant owner login mail', () => {
  const email = 'owner@example.test';
  const redirectUrl = 'https://wayyaam.ru/#/owner-login';

  it('does not attempt delivery before the mail flow is enabled', async () => {
    const send = vi.fn(async () => ({ error: null }));
    expect(await sendOwnerLoginEmail({ email, send })).toBe('disabled');
    expect(send).not.toHaveBeenCalled();
  });

  it('sends a login link for an existing account without any password', async () => {
    const send = vi.fn(async () => ({ error: null }));
    expect(await sendOwnerLoginEmail({ email, redirectUrl, send })).toBe('sent');
    expect(send).toHaveBeenCalledExactlyOnceWith({ email, options: { shouldCreateUser: false, emailRedirectTo: redirectUrl } });
  });

  it('reports provider failure without propagating an account creation error', async () => {
    const send = vi.fn(async () => { throw new Error('provider unavailable'); });
    expect(await sendOwnerLoginEmail({ email, redirectUrl, send })).toBe('failed');
    expect(await sendOwnerLoginEmail({ email, redirectUrl: 'http://wayyaam.ru/#/owner-login', send })).toBe('failed');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does not put the one-time login page into return navigation or PWA resume', () => {
    expect(getNavigationScope('/owner-login?token_hash=test')).toBeNull();
    expect(routeCanBeResumed('/owner-login?token_hash=test')).toBe(false);
  });
});
