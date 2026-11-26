import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { CheckoutScreen } from '../../src/features/checkout/CheckoutScreen';
import { PublicOrderStatusScreen } from '../../src/features/order/PublicOrderStatusScreen';
import { products, restaurant } from '../../src/data/catalog';
import { useCartStore, useOrderStore } from '../../src/features/stores';
import { useClientPlatformStore } from '../../src/features/client-platform/store';
import { defaultRestaurantDeliverySettings } from '../../src/features/restaurant-settings/defaults';
import { defaultPaymentSettings } from '../../src/shared/paymentSettings';
import { createRestaurantOrderFromCart, getPublicRestaurantOrderStatus } from '../../src/shared/api/restaurantOrdersApi';
import { loadCatalog } from '../../src/shared/supabase';
import '../../src/app/styles.css';

vi.mock('../../src/shared/api/restaurantOrdersApi', async (original) => ({
  ...await original<object>(),
  createRestaurantOrderFromCart: vi.fn(),
  getPublicRestaurantOrderStatus: vi.fn()
}));
vi.mock('../../src/shared/supabase', async (original) => ({
  ...await original<object>(), loadCatalog: vi.fn()
}));
vi.mock('../../src/shared/api/settlementsApi', async (original) => ({
  ...await original<object>(), getDeliverySettlements: vi.fn(async () => [])
}));
vi.mock('../../src/shared/api/clientAccountApi', async (original) => ({
  ...await original<object>(),
  restoreClientAccountSession: vi.fn(async () => ({ accountId: 'checkout-test-account', name: 'Тест', phone: '79990000001', expiresAt: '2099-01-01T00:00:00Z' })),
  hasStoredClientSession: vi.fn(() => true)
}));

const onSubmitted = vi.fn();
const availableDish = { ...products[0], is_unlimited: true };
const savedOrderStatus = {
  id: 'saved-without-whatsapp', status: 'new', fulfillmentType: 'takeaway',
  restaurantName: 'Мангал', total: availableDish.price,
  items: [{ id: 'saved-dish', title: availableDish.title, quantity: 1, unitPrice: availableDish.price, lineTotal: availableDish.price }]
};

beforeEach(() => {
  onSubmitted.mockReset();
  vi.mocked(createRestaurantOrderFromCart).mockReset();
  vi.mocked(getPublicRestaurantOrderStatus).mockReset();
  vi.mocked(createRestaurantOrderFromCart).mockResolvedValue(savedOrderStatus.id);
  vi.mocked(getPublicRestaurantOrderStatus).mockResolvedValue(savedOrderStatus as Awaited<ReturnType<typeof getPublicRestaurantOrderStatus>>);
  vi.mocked(loadCatalog).mockResolvedValue({ products: [availableDish] } as Awaited<ReturnType<typeof loadCatalog>>);
  useCartStore.getState().clear();
  useCartStore.getState().add(availableDish);
  useClientPlatformStore.setState({ orders: [], orderConsent: null, carts: {} });
  useOrderStore.getState().setOrder({ mode: 'takeaway', clientName: 'Тест', clientPhone: '79990000001' });
});

function CheckoutJourney({ whatsapp = '' }: { whatsapp?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  return <><output aria-label="Маршрут заказа">{location.pathname}</output><Routes>
    <Route path="/mangal/checkout" element={<CheckoutScreen catalogSlug="mangal" restaurant={{ ...restaurant, whatsapp }} cabins={[]}
      deliverySettings={{ ...defaultRestaurantDeliverySettings, enable_orders: true }} paymentSettings={defaultPaymentSettings} onEditCart={() => {}}
      onSubmitOrder={(orderId, whatsappHref) => { onSubmitted(orderId, whatsappHref); navigate(`/mangal/order/${orderId}`, { replace: true, state: { confirmationOrderId: orderId, whatsappHref, redirectAt: Date.now() + 15000 } }); }} />} />
    <Route path="/mangal/order/:orderId" element={<PublicOrderStatusScreen catalogSlug="mangal" orderId={savedOrderStatus.id} />} />
  </Routes></>;
}

const renderJourney = (whatsapp = '') => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
  <MemoryRouter initialEntries={['/mangal/checkout']}><CheckoutJourney whatsapp={whatsapp} /></MemoryRouter>
</QueryClientProvider>);

test('saves an order without a restaurant phone and opens its live status in the app', async () => {
  const screen = await renderJourney();
  const submit = screen.getByRole('button', { name: 'Отправить заказ', exact: true });
  await expect.element(submit).toBeEnabled();
  await submit.click();
  await expect.element(screen.getByLabelText('Маршрут заказа')).toHaveTextContent('/mangal/order/saved-without-whatsapp');
  await expect.element(screen.getByRole('heading', { name: 'Заказ отправлен', exact: true })).toBeVisible();
  expect(createRestaurantOrderFromCart).toHaveBeenCalledTimes(1);
  expect(onSubmitted).toHaveBeenCalledWith(savedOrderStatus.id, '');
  expect(createRestaurantOrderFromCart).toHaveBeenCalledWith(expect.objectContaining({ slug: 'mangal', catalogSource: 'legacy', fulfillmentType: 'takeaway', idempotencyKey: expect.any(String) }));
  expect(useClientPlatformStore.getState().orders.filter(order => order.id === savedOrderStatus.id)).toHaveLength(1);
  expect(useCartStore.getState().items).toHaveLength(0);
  expect(screen.getByRole('link', { name: 'Перейти сейчас' }).query()).toBeNull();
  expect(document.querySelector('a[href="#"], a[href^="https://wa.me/"]')).toBeNull();
  expect(document.querySelector('.order-confirmation-new__redirect')).toBeNull();
});

test('keeps the customer phone requirement when the restaurant WhatsApp is absent', async () => {
  const screen = await renderJourney();
  await expect.element(screen.getByRole('button', { name: 'Отправить заказ', exact: true })).toBeEnabled();
  await screen.getByRole('textbox', { name: /^Телефон/ }).fill('');
  await expect.element(screen.getByRole('button', { name: 'Отправить заказ', exact: true })).toBeDisabled();
  expect(createRestaurantOrderFromCart).not.toHaveBeenCalled();
});

test('keeps the existing WhatsApp confirmation linked to an already saved order', async () => {
  const screen = await renderJourney('79990000000');
  await expect.element(screen.getByRole('button', { name: 'Отправить заказ', exact: true })).toBeEnabled();
  await screen.getByRole('button', { name: 'Отправить заказ', exact: true }).click();
  await expect.element(screen.getByRole('link', { name: 'Перейти сейчас' })).toHaveAttribute('href', expect.stringContaining('https://wa.me/79990000000?text='));
  const href = screen.getByRole('link', { name: 'Перейти сейчас' }).element().getAttribute('href') || '';
  expect(decodeURIComponent(href)).toContain('/#/mangal/order/saved-without-whatsapp');
  expect(createRestaurantOrderFromCart).toHaveBeenCalledTimes(1);
});

test('shows live status immediately instead of a permanent WhatsApp confirmation when the href is empty', async () => {
  useClientPlatformStore.getState().submitOrder({
    id: savedOrderStatus.id, restaurantSlug: 'mangal', restaurantName: 'Мангал', orderType: 'pickup', deliveryProvider: 'pickup',
    paymentMethod: 'cash', status: 'new', paymentStatus: 'unpaid', totalAmount: availableDish.price, addressLine: '', clientName: 'Тест', clientPhone: '79990000001',
    createdAt: new Date().toISOString(), estimatedTimeMin: 10, estimatedTimeMax: 20,
    items: [{ dishId: availableDish.id, name: availableDish.title, price: availableDish.price, quantity: 1 }]
  });
  const redirect = vi.fn();
  const screen = await render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[{ pathname: `/mangal/order/${savedOrderStatus.id}`, state: { confirmationOrderId: savedOrderStatus.id, whatsappHref: '', redirectAt: Date.now() } }]}>
      <PublicOrderStatusScreen catalogSlug="mangal" orderId={savedOrderStatus.id} onWhatsappRedirect={redirect} />
    </MemoryRouter>
  </QueryClientProvider>);
  await expect.element(screen.getByRole('heading', { name: 'Заказ отправлен', exact: true })).toBeVisible();
  expect(screen.getByText(/WhatsApp ресторана не указан/).query()).toBeNull();
  expect(screen.getByRole('link', { name: 'Перейти сейчас' }).query()).toBeNull();
  expect(redirect).not.toHaveBeenCalled();
});
