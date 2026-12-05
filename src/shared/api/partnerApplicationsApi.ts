import { supabase } from '../supabase';

export type PartnerApplicationKind = 'restaurant' | 'shop' | 'courier';
export type PartnerApplication = {
  id: string;
  application_kind: PartnerApplicationKind;
  applicant_name: string;
  applicant_phone: string;
  applicant_email: string;
  details: Record<string, unknown>;
  status: 'pending' | 'reviewing' | 'approved' | 'rejected';
  created_at: string;
  demo_user_id?: string | null;
};

export const partnerApplicationsPageSize = 25;
export const partnerApplicationsKey = ['platform-partner-applications'] as const;

export function applicationBusinessName(application: PartnerApplication) {
  const name = application.details?.businessName;
  return typeof name === 'string' && name.trim() ? name.trim() : application.applicant_name;
}

export async function getPartnerApplications(page: number): Promise<{ items: PartnerApplication[]; total: number }> {
  if (!supabase) throw new Error('База заявок недоступна.');
  const offset = (page - 1) * partnerApplicationsPageSize;
  const { data, count, error } = await supabase.from('partner_applications')
    .select('id, application_kind, applicant_name, applicant_phone, applicant_email, details, status, created_at, demo_user_id', { count: 'exact' })
    .order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(offset, offset + partnerApplicationsPageSize - 1);
  if (error) throw error;
  return { items: (data ?? []) as PartnerApplication[], total: count ?? 0 };
}

export async function markPartnerApplicationProcessed(id: string) {
  if (!supabase) throw new Error('База заявок недоступна.');
  const { error } = await supabase.from('partner_applications')
    .update({ status: 'approved', updated_at: new Date().toISOString() })
    .eq('id', id).in('status', ['pending', 'reviewing']).select('id').single();
  if (error) throw error;
}

export type PartnerApplicationInput = {
  kind: PartnerApplicationKind;
  applicantName: string;
  applicantPhone: string;
  applicantEmail: string;
  details: Record<string, unknown>;
  acceptedTerms: boolean;
};

const partnerApplicationErrors: Record<string, string> = {
  invalid_application_kind: 'Выберите направление заявки.',
  invalid_applicant_name: 'Укажите имя и фамилию.',
  invalid_applicant_phone: 'Проверьте номер телефона.',
  invalid_applicant_email: 'Проверьте адрес электронной почты.',
  invalid_application_details: 'Проверьте данные заявки.',
  terms_are_required: 'Подтвердите согласие на обработку данных.'
};

export async function submitPartnerApplication(input: PartnerApplicationInput): Promise<string> {
  if (import.meta.env.MODE === 'test') return crypto.randomUUID();
  if (!supabase) throw new Error('Сервис заявок недоступен. Повторите позже.');

  const { data, error } = await supabase.rpc('submit_partner_application', {
    p_application_kind: input.kind,
    p_applicant_name: input.applicantName,
    p_applicant_phone: input.applicantPhone,
    p_applicant_email: input.applicantEmail,
    p_details: input.details,
    p_accepted_terms: input.acceptedTerms
  });

  if (error) {
    const knownError = Object.entries(partnerApplicationErrors)
      .find(([code]) => error.message.includes(code));
    throw new Error(knownError?.[1] ?? 'Не удалось отправить заявку. Повторите ещё раз.');
  }

  if (typeof data !== 'string' || !data) {
    throw new Error('Не удалось получить номер заявки. Повторите ещё раз.');
  }

  return data;
}
