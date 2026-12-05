import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import { isVillagePreview, orderIntakePausedMessage } from '../orderIntake';

export const orderIntakeKey = (slug: string) => ['catalog-order-intake', slug] as const;

export function useOrderIntake(slug: string) {
  const query = useQuery({
    queryKey: orderIntakeKey(slug),
    enabled: Boolean(slug && supabase) && !isVillagePreview(slug),
    queryFn: async () => {
      const { data, error } = await supabase!.from('catalogs').select('accepting_orders').eq('slug', slug).single();
      if (error) throw error;
      return data.accepting_orders === true;
    },
    refetchInterval: 15_000,
    refetchOnWindowFocus: 'always',
    retry: 1
  });
  const accepting = isVillagePreview(slug) ? false : supabase ? query.data : true;
  const notice = accepting === false ? orderIntakePausedMessage
    : accepting === true ? ''
    : query.isError ? 'Не удалось проверить приём заказов. Повторим проверку автоматически.'
    : 'Проверяем приём заказов…';
  return { accepting, notice, refetch: query.refetch };
}
