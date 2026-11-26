import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClientPlatformOrder } from '../../src/shared/api/clientPlatformApi';

const backend = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../../src/shared/supabase', () => ({
  supabase: {
    rpc: backend.rpc,
    from: (table: string) => {
      if (table === 'catalogs') return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: 'catalog-test' }, error: null }) }) }) };
      if (table === 'orders') return { update: () => ({ eq: async () => ({ error: null }) }) };
      throw new Error(`Unexpected table: ${table}`);
    }
  }
}));

const orderInput = (slug: string): Parameters<typeof createClientPlatformOrder>[0] => ({
  restaurant: { slug, description: '', addressLine: '', lat: null, lng: null, deliveryProvider: 'restaurant' },
  profile: { name: 'Тест', phone: '79990000001' },
  draft: {
    orderType: 'pickup', clientName: 'Тест', clientPhone: '79990000001', boothName: '', addressId: '', deliverySettlement: '', deliveryAddress: '',
    deliveryLat: 0, deliveryLng: 0, deliveryAccuracyM: null, deliveryEntrance: '', deliveryFloor: '', deliveryApartment: '', deliveryIntercomCode: '',
    deliveryLandmark: '', deliveryComment: '', paymentMethod: 'cash'
  },
  lines: [{ dishId: '0233ea88-130e-4439-ad3d-7b4b5564a55e', quantity: 1 }],
  dishes: [], subtotal: 350, deliveryFee: 0, total: 350
});

beforeEach(() => { backend.rpc.mockReset(); backend.rpc.mockResolvedValue({ data: 'saved-order', error: null }); });

describe('restaurant catalog order routing', () => {
  it('uses modern Mangal marketplace offers without forcing its separate legacy restaurant RPC', async () => {
    expect(await createClientPlatformOrder(orderInput('mangal'))).toBe('saved-order');
    expect(backend.rpc).toHaveBeenCalledWith('create_public_restaurant_order', expect.objectContaining({
      items: [{ product_id: '0233ea88-130e-4439-ad3d-7b4b5564a55e', quantity: 1, options: [] }]
    }));
  });

  it('continues using the modern RPC for another catalog with UUID dishes', async () => {
    expect(await createClientPlatformOrder(orderInput('modern-restaurant'))).toBe('saved-order');
    expect(backend.rpc).toHaveBeenCalledWith('create_public_restaurant_order', expect.any(Object));
  });
  it('rejects a missing RPC order ID instead of reporting a saved order', async () => {
    backend.rpc.mockResolvedValueOnce({ data: null, error: null });
    await expect(createClientPlatformOrder(orderInput('modern-restaurant'))).rejects.toThrow('Заказ не был сохранён');
  });

});
