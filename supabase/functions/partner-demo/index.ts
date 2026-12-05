import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';
import { validateDemoRegistration, type DemoRegistration } from '../_shared/partnerDemo.ts';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Cache-Control': 'no-store' };
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return respond({ error: 'method_not_allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('CATALOGG_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  let createdId: string | undefined;
  try {
    const body = await request.json();
    if (body.action === 'review') {
      const token = request.headers.get('Authorization')?.replace(/^Bearer /i, '') ?? '';
      const { data: viewer, error: viewerError } = await admin.auth.getUser(token);
      if (viewerError || !viewer.user) return respond({ error: 'Войдите в админку.' }, 401);
      const viewerClient = createClient(url, key, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
      const { data: allowed, error: permissionError } = await viewerClient.rpc('is_platform_admin');
      if (permissionError || allowed !== true) return respond({ error: 'Нет доступа.' }, 403);
      const { data, error } = await admin.rpc('review_partner_demo', { requested_id: body.applicationId, requested_decision: body.decision });
      if (error) throw error;
      if (body.decision === 'rejected' && data?.user_id) {
        const { error: deleteError } = await admin.auth.admin.deleteUser(data.user_id);
        if (deleteError) return respond({ error: 'Доступ закрыт. Удаление аккаунта не завершено — повторите отклонение.' }, 409);
      }
      return respond({ ok: true });
    }
    if (body.action !== 'register') return respond({ error: 'Неизвестное действие.' }, 400);
    const input = body.input as DemoRegistration;
    const validation = validateDemoRegistration(input);
    if (validation) return respond({ error: validation }, 400);
    const email = input.applicantEmail.trim().toLowerCase();
    const { data: created, error: createError } = await admin.auth.admin.createUser({ email, password: input.password, email_confirm: true });
    if (createError || !created.user) return respond({ error: 'Не удалось создать аккаунт. Если почта уже зарегистрирована, войдите в аккаунт.' }, 400);
    createdId = created.user.id;
    const { data: applicationId, error: appError } = await admin.rpc('create_partner_demo_application', {
      requested_user_id: createdId, requested_kind: input.kind,
      requested_name: input.applicantName.trim(), requested_email: email,
      requested_phone: input.applicantPhone.trim(), requested_details: input.details
    });
    if (appError) throw appError;
    const { data: login, error: loginError } = await admin.auth.signInWithPassword({ email, password: input.password });
    if (loginError || !login.session) throw loginError ?? new Error('session_missing');
    return respond({ applicationId, session: { access_token: login.session.access_token, refresh_token: login.session.refresh_token } });
  } catch {
    if (createdId) {
      await admin.from('partner_applications').delete().eq('demo_user_id', createdId).eq('status', 'pending');
      await admin.auth.admin.deleteUser(createdId);
    }
    return respond({ error: 'Не удалось завершить действие. Повторите позже.' }, 400);
  }
});
