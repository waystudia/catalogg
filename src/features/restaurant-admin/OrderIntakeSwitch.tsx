import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { orderIntakeKey, useOrderIntake } from '../../shared/api/useOrderIntake';
import { supabase } from '../../shared/supabase';
import './order-intake-switch.css';

export function OrderIntakeSwitch({ catalogSlug }: { catalogSlug: string }) {
  const { accepting, refetch } = useOrderIntake(catalogSlug);
  const cache = useQueryClient();
  const update = useMutation({
    mutationFn: async ({ slug, next }: { slug: string; next: boolean }) => {
      if (!supabase) throw new Error();
      const { data, error } = await supabase.from('catalogs').update({ accepting_orders: next })
        .eq('slug', slug).select('accepting_orders').single();
      if (error || data.accepting_orders !== next) throw new Error();
      return next;
    },
    onSuccess: (next, { slug }) => {
      cache.setQueryData(orderIntakeKey(slug), next);
      void cache.invalidateQueries({ queryKey: orderIntakeKey(slug) });
      toast.success(next ? 'Приём заказов включён' : 'Приём заказов приостановлен');
    },
    onError: () => {
      toast.error('Не удалось сохранить приём заказов. Проверьте соединение и права доступа.');
      void refetch();
    }
  });

  return (
    <button className="restaurant-admin__intake" type="button" role="switch" aria-label="Приём заказов"
      aria-checked={accepting === true} aria-busy={update.isPending}
      disabled={accepting === undefined || !supabase || update.isPending}
      onClick={() => update.mutate({ slug: catalogSlug, next: !accepting })}>
      <span aria-hidden="true" className="restaurant-admin__intake-track" />
      <span>{accepting === undefined ? 'Проверяем приём' : accepting ? 'Приём включён' : 'Приём на паузе'}</span>
    </button>
  );
}
