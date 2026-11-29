import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { PlatformDriversPage } from '../../src/features/platform-admin-drivers/PlatformDriversPage';
import type { PlatformDriver } from '../../src/shared/api/platformTypes';
import '../../src/pages/platform-admin/platform-admin.css';

const exampleDriver: PlatformDriver = {
  id: 'driver-1', userId: 'user-1', name: 'Тестовый водитель', phone: '', email: '',
  vehicleInfo: '', carNumber: '', photoUrl: '', cityName: 'Тестовое село',
  serviceSettlements: [], isActive: true, isOnline: true, isPremium: false,
  status: 'online', rating: 5, debt: 0, maxActiveDeliveries: 2, createdAt: '2026-11-29'
};

vi.mock('../../src/shared/api/driversApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/shared/api/driversApi')>(),
  getDrivers: vi.fn(async () => [exampleDriver]),
  getPlatformDriverActivity: vi.fn(async () => [])
}));

vi.mock('../../src/shared/api/settlementsApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/shared/api/settlementsApi')>(),
  getDeliverySettlements: vi.fn(async () => [])
}));

const renderDrivers = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <PlatformDriversPage />
  </QueryClientProvider>
);

test('driver filters reveal, apply, and keep their selection while collapsed', async () => {
  await page.viewport(319, 620);
  const screen = await renderDrivers();
  const toggle = screen.getByRole('button', { name: 'Фильтры' });
  await expect.element(screen.getByText(exampleDriver.name)).toBeVisible();
  await expect.element(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect.element(toggle).toHaveAttribute('aria-expanded', 'true');
  await screen.getByRole('button', { name: 'Оффлайн', exact: true }).click();
  await expect.element(screen.getByText(exampleDriver.name)).not.toBeInTheDocument();
  await toggle.click();
  await expect.element(screen.getByRole('button', { name: 'Оффлайн', exact: true })).not.toBeInTheDocument();
  await expect.element(screen.getByText(exampleDriver.name)).not.toBeInTheDocument();
  await toggle.click();
  await expect.element(screen.getByRole('button', { name: 'Оффлайн', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await screen.getByRole('button', { name: 'Все', exact: true }).click();
  await expect.element(screen.getByText(exampleDriver.name)).toBeVisible();
});

test('driver actions own a centered square trigger and dismiss with Escape or outside click', async () => {
  await page.viewport(319, 620);
  const screen = await renderDrivers();
  const toggle = screen.getByRole('button', { name: 'Действия' });
  const profile = screen.getByRole('button', { name: 'Профиль', exact: true });
  await expect.element(screen.getByText(exampleDriver.name)).toBeVisible();
  await toggle.click();
  await expect.element(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect.element(profile).toBeVisible();
  const trigger = toggle.element().getBoundingClientRect();
  const icon = toggle.element().querySelector('svg')!.getBoundingClientRect();
  expect(trigger.width).toBeGreaterThanOrEqual(44);
  expect(trigger.width).toBeCloseTo(trigger.height, 0);
  expect(icon.left + icon.width / 2).toBeCloseTo(trigger.left + trigger.width / 2, 0);
  expect(icon.top + icon.height / 2).toBeCloseTo(trigger.top + trigger.height / 2, 0);
  await userEvent.keyboard('{Escape}');
  await expect.element(profile).not.toBeInTheDocument();
  await expect.element(toggle).toHaveFocus();
  await toggle.click();
  await screen.getByRole('heading', { name: 'Водители' }).click();
  await expect.element(profile).not.toBeInTheDocument();
  await expect.element(toggle).toHaveAttribute('aria-expanded', 'false');
});
