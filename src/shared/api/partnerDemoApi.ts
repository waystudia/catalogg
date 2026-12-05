import { supabase, preserveSupabaseSessionForRedirect } from '../supabase';
import { copySupabaseSessionToScope, getSupabaseAuthScope } from '../supabaseAuthScope';
import type { PartnerApplicationInput } from './partnerApplicationsApi';
export type PartnerDemo = { id: string; kind: 'courier' | 'restaurant' | 'shop'; name: string; details: Record<string, unknown>; status: 'pending' | 'reviewing' | 'approved'; redirect: string | null };
async function callDemo(body: Record<string, unknown>) {
 if (!supabase) throw new Error('Сервис регистрации недоступен.');
 const { data, error } = await supabase.functions.invoke('partner-demo', { body });
 if (error || data?.error) throw new Error(data?.error ?? 'Не удалось выполнить действие. Проверьте данные и повторите.');
 return data;
}
export async function registerPartnerDemo(input: PartnerApplicationInput & { password: string }): Promise<string> {
 const data = await callDemo({ action: 'register', input });
 if (!data?.session || !data?.applicationId) throw new Error('Не удалось открыть кабинет.');
 const { error } = await supabase!.auth.setSession(data.session);
 if (error) throw new Error('Аккаунт создан. Войдите с указанной почтой и паролем.');
 return data.applicationId;
}
export async function getMyPartnerDemo(): Promise<PartnerDemo | null> {
 if (!supabase) throw new Error('Сервис кабинета недоступен.');
 const { data: session } = await supabase.auth.getSession();
 if (!session.session) return null;
 const { data, error } = await supabase.rpc('get_my_partner_demo');
 if (error) throw new Error('Не удалось проверить доступ. Попробуйте ещё раз.');
 return data as PartnerDemo | null;
}
export async function reviewPartnerDemo(applicationId: string, decision: 'approved' | 'rejected') {
 await callDemo({ action: 'review', applicationId, decision });
}
export async function openApprovedPartnerWorkspace(redirect: string) {
 // Accept only workspace routes, never an external URL returned by data.
 if (!(redirect === '/driver' || /^\/[\wа-яё-]+\/dashboard$/i.test(redirect))) throw new Error('Кабинет пока недоступен.');
 const session = (await supabase?.auth.getSession())?.data.session;
 if (!session) throw new Error('Войдите в аккаунт.');
 preserveSupabaseSessionForRedirect(redirect);
 copySupabaseSessionToScope(getSupabaseAuthScope(redirect), JSON.stringify(session));
 window.location.hash = redirect;
 window.location.reload();
}
export async function signOutPartnerDemo() {
 await supabase?.auth.signOut({ scope: 'local' });
}
