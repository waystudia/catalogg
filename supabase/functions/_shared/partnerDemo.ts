export type DemoRegistration = {
  kind: 'restaurant' | 'shop' | 'courier';
  applicantName: string;
  applicantPhone: string;
  applicantEmail: string;
  password: string;
  acceptedTerms: boolean;
  details: Record<string, unknown>;
};
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
export function validateDemoRegistration(value: DemoRegistration): string | null {
  if (!value || !['restaurant', 'shop', 'courier'].includes(value.kind)) return 'Выберите направление.';
  if (text(value.applicantName).length < 3 || text(value.applicantName).length > 120) return 'Проверьте имя.';
  if (!/^\+?[0-9 ()-]{10,24}$/.test(text(value.applicantPhone))) return 'Проверьте телефон.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(value.applicantEmail)) || text(value.applicantEmail).length > 160) return 'Проверьте почту.';
  if (typeof value.password !== 'string' || value.password.length < 8 || value.password.length > 72) return 'Пароль должен содержать от 8 до 72 символов.';
  if (value.acceptedTerms !== true) return 'Необходимо принять условия.';
  if (!value.details || Array.isArray(value.details) || typeof value.details !== 'object' || JSON.stringify(value.details).length > 12000) return 'Проверьте данные заявки.';
  if (!text(value.details.city)) return 'Укажите населённый пункт.';
  if (value.kind !== 'courier' && !text(value.details.businessName)) return 'Укажите название бизнеса.';
  return null;
}
