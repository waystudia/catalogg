import type { SupabaseAuthScope } from './supabaseAuthScope';

export function getEmailLoginTarget(target: unknown): { path: string; scope: SupabaseAuthScope } {
  if (target === '/admin') return { path: '/admin/clients', scope: 'platform-admin' };
  if (typeof target === 'string' && (target === '/restaurant/activation' || /^\/[a-z0-9]+(?:-[a-z0-9]+)*\/dashboard$/.test(target))) {
    return { path: target, scope: 'restaurant-admin' };
  }
  throw new Error('Эта ссылка не привязана к доступному кабинету.');
}
