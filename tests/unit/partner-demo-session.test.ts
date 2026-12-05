import { expect, test, vi } from 'vitest';
const state = vi.hoisted(() => ({ invoke: vi.fn(), setSession: vi.fn(), getSession: vi.fn(), rpc: vi.fn(), signOut: vi.fn() }));
vi.mock('../../src/shared/supabase', () => ({ supabase: { functions: { invoke: state.invoke }, auth: { setSession: state.setSession, getSession: state.getSession, signOut: state.signOut }, rpc: state.rpc }, preserveSupabaseSessionForRedirect: vi.fn() }));
import { getMyPartnerDemo, registerPartnerDemo, reviewPartnerDemo, openApprovedPartnerWorkspace } from '../../src/shared/api/partnerDemoApi';
const input = { kind: 'courier' as const, applicantName: 'Test User', applicantPhone: '+70000000030', applicantEmail: 'qa@example.com', acceptedTerms: true, details: { city: 'Грозный' }, password: 'SafeTest1234' };
test('registration installs the returned session before returning the application id', async () => {
 const session = { access_token: 'test-access', refresh_token: 'test-refresh' };
 state.invoke.mockResolvedValue({ data: { applicationId: 'application-id', session }, error: null });
 state.setSession.mockResolvedValue({ error: null });
 expect(await registerPartnerDemo(input)).toBe('application-id');
 expect(state.setSession).toHaveBeenCalledWith(session);
 state.setSession.mockResolvedValue({ error: new Error('session failed') });
 await expect(registerPartnerDemo(input)).rejects.toThrow('Аккаунт создан');
});
test('registration failures never pretend that an account was opened', async () => {
 state.invoke.mockResolvedValue({ data: { error: 'Ошибка регистрации' }, error: null });
 await expect(registerPartnerDemo(input)).rejects.toThrow('Ошибка регистрации');
 state.invoke.mockResolvedValue({ data: {}, error: null });
 await expect(registerPartnerDemo(input)).rejects.toThrow('Не удалось открыть кабинет');
 state.invoke.mockResolvedValue({ data: null, error: new Error('network') });
 await expect(registerPartnerDemo(input)).rejects.toThrow('Не удалось выполнить действие');
});
test('workspace is gated by a server lookup and fails closed when checking fails', async () => {
 state.getSession.mockResolvedValue({ data: { session: null } });
 expect(await getMyPartnerDemo()).toBeNull();
 state.getSession.mockResolvedValue({ data: { session: { user: { id: 'test' } } } });
 state.rpc.mockResolvedValue({ data: null, error: null });
 expect(await getMyPartnerDemo()).toBeNull();
 state.rpc.mockResolvedValue({ data: { id: 'own-id', status: 'pending' }, error: null });
 expect(await getMyPartnerDemo()).toEqual({ id: 'own-id', status: 'pending' });
 state.rpc.mockResolvedValue({ data: null, error: new Error('network') });
 await expect(getMyPartnerDemo()).rejects.toThrow('Не удалось проверить доступ');
});
test('moderation carries only the selected id and decision and does not allow external workspace redirects', async () => {
 state.invoke.mockResolvedValue({ data: { ok: true }, error: null });
 await reviewPartnerDemo('test-id', 'rejected');
 expect(state.invoke).toHaveBeenCalledWith('partner-demo', { body: { action: 'review', applicationId: 'test-id', decision: 'rejected' } });
 for (const url of ['https://example.com', '//example.com', '/admin', '/driver/../admin']) await expect(openApprovedPartnerWorkspace(url)).rejects.toThrow('Кабинет пока недоступен');
});
