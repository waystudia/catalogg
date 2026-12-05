import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { RestaurantOrder } from '../../shared/api/restaurantOrdersApi';
import { calculateRestaurantFinance } from './restaurantFinance';

const order = (overrides: Partial<RestaurantOrder> = {}): RestaurantOrder => ({
  id: 'order-1',
  orderNumber: 'M0001',
  catalogId: 'catalog-1',
  clientName: 'Клиент',
  clientPhone: '',
  fulfillmentType: 'delivery',
  cabinLabel: '',
  deliveryAddress: '',
  deliveryLat: null,
  deliveryLng: null,
  clientAccuracyM: null,
  deliveryCity: '',
  deliverySettlement: '',
  restaurantAddress: '',
  restaurantCity: '',
  restaurantLat: null,
  restaurantLng: null,
  comment: '',
  status: 'completed',
  paymentStatus: 'confirmed',
  deliveryStatus: 'delivered',
  deliveryId: null,
  deliveryUpdatedAt: null,
  driverName: null,
  driverPhone: null,
  driverVehicleInfo: null,
  driverCarNumber: null,
  driverPhotoUrl: null,
  driverLat: null,
  driverLng: null,
  driverLocationAt: null,
  restaurantPaymentConfirmedAt: null,
  pickupQrConfirmedAt: null,
  subtotal: 690,
  deliveryFee: 0,
  courierPayout: 200,
  total: 690,
  createdAt: new Date().toISOString(),
  acceptedAt: null,
  readyAt: null,
  completedAt: null,
  cancellationReason: '',
  qrToken: null,
  qrExpiresAt: null,
  verificationCode: null,
  items: [],
  ...overrides
});

describe('restaurant finance summary', () => {
  it('shows gross restaurant receipts and keeps a fixed platform debt separate', () => {
    assert.deepEqual(
      calculateRestaurantFinance([order()], {
        tariffType: 'fixed',
        tariffPercent: 7,
        tariffFixed: 30
      }),
      { grossRevenue: 690, platformDebt: 30, courierExpense: 200, netRevenue: 460 }
    );
  });

  it('keeps free delivery out of the client total and records the courier payout as a restaurant expense', () => {
    assert.deepEqual(
      calculateRestaurantFinance([order({ subtotal: 1500, deliveryFee: 0, total: 1500, courierPayout: 200 })], null),
      { grossRevenue: 1500, platformDebt: 0, courierExpense: 200, netRevenue: 1300 }
    );
  });

  it('counts only live orders in receipts, fees and courier payouts', () => {
    assert.deepEqual(
      calculateRestaurantFinance([order(), order({ isTestOrder: true, total: 10000 })], {
        tariffType: 'fixed', tariffPercent: 0, tariffFixed: 30
      }),
      { grossRevenue: 690, platformDebt: 30, courierExpense: 200, netRevenue: 460 }
    );
  });

  it('does not count cancelled orders in revenue or platform debt', () => {
    assert.deepEqual(
      calculateRestaurantFinance([order({ status: 'cancelled' })], {
        tariffType: 'fixed',
        tariffPercent: 7,
        tariffFixed: 30
      }),
      { grossRevenue: 0, platformDebt: 0, courierExpense: 0, netRevenue: 0 }
    );
  });
});
