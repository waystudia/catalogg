import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { CheckoutScreen } from '../../src/features/checkout/CheckoutScreen';
import { ClientPlatformApp } from '../../src/pages/client-platform/ClientPlatformApp';
import { restaurant, products } from '../../src/data/catalog';
import { clientPlatformSnapshot } from '../../src/features/client-platform/mockData';
import { useCartStore, useOrderStore } from '../../src/features/stores';
import { useClientPlatformStore } from '../../src/features/client-platform/store';
import { defaultRestaurantDeliverySettings } from '../../src/features/restaurant-settings/defaults';
import { defaultPaymentSettings } from '../../src/shared/paymentSettings';
import '../../src/app/styles.css';

vi.mock('../../src/shared/api/settlementsApi', async (original) => ({ ...await original<object>(), getDeliverySettlements: vi.fn(async () => []) }));
vi.mock('../../src/shared/api/clientAccountApi', async (original) => ({
  ...await original<object>(), restoreClientAccountSession: vi.fn(async () => ({ name: 'Тест', phone: '79990000001' })), hasStoredClientSession: vi.fn(() => true)
}));
vi.mock('../../src/shared/api/clientPlatformApi', async (original) => ({
  ...await original<object>(),
  getClientPlatformSnapshot: vi.fn(async () => ({
    ...clientPlatformSnapshot,
    restaurants: clientPlatformSnapshot.restaurants.map(row => ({ ...row, deliveryPricingMode: 'quote', freeDeliveryFrom: 1500 })),
    dishes: [{ ...clientPlatformSnapshot.dishes[0], id: 'quote-dish', restaurantSlug: 'mangal', price: 500 }]
  })),
  getClientPlatformProductImages: vi.fn(async () => ({})),
  subscribeClientPlatformSnapshotRealtime: vi.fn(() => () => {})
}));

beforeEach(() => {
  useCartStore.getState().clear();
  useOrderStore.getState().setOrder({ mode: 'delivery', clientName: 'Тест', clientPhone: '79990000001' });
  useClientPlatformStore.setState({ carts: { mangal: [{ dishId: 'quote-dish', quantity: 1 }] }, checkoutDrafts: {} });
  useClientPlatformStore.getState().updateCheckoutDraft('mangal', { orderType: 'delivery' });
});

const legacyCheckout = (subtotal: number) => {
  useCartStore.getState().add({ ...products[0], price: subtotal, is_unlimited: true });
  return render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><CheckoutScreen catalogSlug="mangal" restaurant={{ ...restaurant, delivery_pricing_mode: 'quote' }} cabins={[]}
    deliverySettings={{ ...defaultRestaurantDeliverySettings, free_delivery_from: 1500 }} paymentSettings={defaultPaymentSettings} onEditCart={() => {}} onSubmitOrder={() => {}} /></MemoryRouter></QueryClientProvider>);
};

test('shows courier pricing and a food-only total below the free delivery threshold', async () => {
  const screen = await legacyCheckout(500);
  await expect.element(screen.getByText('По тарифу курьера', { exact: true })).toBeVisible();
  expect(screen.getByText(/Бесплатно от 1\s*500 ₽/).query()).not.toBeNull();
  await expect.element(screen.getByText('Итого без доставки', { exact: true })).toBeVisible();
});

test('shows free delivery and the normal total at exactly 1500 ₽', async () => {
  const screen = await legacyCheckout(1500);
  await expect.element(screen.getByText('0 ₽', { exact: true })).toBeVisible();
  expect(screen.getByText('По тарифу курьера', { exact: true }).query()).toBeNull();
  expect(screen.getByText('Итого без доставки', { exact: true }).query()).toBeNull();
});

test('does not invent the old 120 ₽ fee in the marketplace payment step', async () => {
  const screen = await render(<MemoryRouter initialEntries={['/r/mangal/payment']}><Routes><Route path="/r/:slug/*" element={<ClientPlatformApp />} /></Routes></MemoryRouter>);
  await expect.element(screen.getByText('Сумма без доставки', { exact: true })).toBeVisible();
  await expect.element(screen.getByText('Доставка: По тарифу курьера', { exact: true })).toBeVisible();
  expect(screen.getByText('620 ₽', { exact: true }).query()).toBeNull();
});
