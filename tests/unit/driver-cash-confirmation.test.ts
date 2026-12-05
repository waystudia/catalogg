import { describe, expect, it, vi } from 'vitest';
import { confirmDriverRestaurantCash } from '../../src/shared/api/deliveryApi';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../../src/shared/supabase', () => ({ supabase: { rpc } }));

describe('передача наличных заведению', () => {
  it('подтверждает передачу по времени, записанному сервером', async () => {
    const confirmedAt = '2026-12-03T22:42:00.000Z';
    rpc.mockResolvedValueOnce({ data: { confirmed_at: confirmedAt, amount: 350 }, error: null });
    await expect(confirmDriverRestaurantCash('delivery-id')).resolves.toBe(confirmedAt);
    expect(rpc).toHaveBeenCalledWith('confirm_current_driver_restaurant_order_payment', { target_delivery_id: 'delivery-id' });
  });

  it.each([
    { data: null, error: null },
    { data: { amount: 350 }, error: null },
    { data: null, error: { message: 'denied' } }
  ])('не отмечает заказ оплаченным без серверной отметки', async (reply) => {
    rpc.mockResolvedValueOnce(reply);
    await expect(confirmDriverRestaurantCash('delivery-id')).rejects.toThrow();
  });
});
