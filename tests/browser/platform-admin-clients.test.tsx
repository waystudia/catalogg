import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { PlatformAdminApp } from '../../src/pages/platform-admin/PlatformAdminApp';
import { ExactBackProvider } from '../../src/shared/ExactBackNavigation';
import type { ClientListParams, PlatformClient } from '../../src/shared/api/platformTypes';

vi.mock('../../src/shared/api/platformAdminApi', () => ({
  getPlatformAdminAccess: async () => ({ hasSession: true, isPlatformAdmin: true, email: 'admin@example.test' }),
  signOutPlatformAdmin: vi.fn()
}));

vi.mock('../../src/shared/api/templatesApi', async (original) => ({
  ...await original<object>(),
  getTemplateOptions: async () => []
}));

vi.mock('../../src/shared/api/clientsApi', async (original) => ({
  ...await original<object>(),
  getClients: async ({ search }: ClientListParams) => {
    const client: PlatformClient = {
      id: 'existing-client',
      companyName: 'Мангал',
      ownerName: '',
      email: 'owner-with-an-unusually-long-address@example.test',
      phone: '',
      primaryCity: 'Цоци-Юрт',
      serviceSettlements: ['Цоци-Юрт'],
      status: 'active',
      planCode: 'trial',
      subscriptionStatus: 'trial',
      subscriptionEndsAt: null,
      catalogId: 'existing-catalog',
      catalogName: 'Меню Мангал',
      catalogSlug: 'mangal',
      catalogStatus: 'published',
      templateName: 'Ресторан',
      templateKey: 'restaurant-modern',
      templateVersion: 1,
      businessType: 'restaurant',
      logoUrl: '',
      createdAt: '2026-11-27'
    };
    return search ? { data: [], count: 0 } : { data: [client], count: 1 };
  }
}));

const admin = (path: string) => render(
  <MemoryRouter initialEntries={[path]}>
    <ExactBackProvider><PlatformAdminApp /></ExactBackProvider>
  </MemoryRouter>
);

test('opens and dismisses genuine actions for the published client at 319px', async () => {
  await page.viewport(319, 619);
  const screen = await admin('/admin/clients');
  const actions = screen.getByRole('button', { name: 'Действия: Мангал', exact: true });
  await expect.element(actions).toBeVisible();
  const button = actions.element().getBoundingClientRect();
  const icon = actions.element().querySelector('svg')!.getBoundingClientRect();
  expect(button.width).toBeGreaterThanOrEqual(44);
  expect(button.height).toBe(button.width);
  expect(Math.abs(icon.x + icon.width / 2 - button.x - button.width / 2)).toBeLessThan(1);
  expect(Math.abs(icon.y + icon.height / 2 - button.y - button.height / 2)).toBeLessThan(1);
  const publicLink = screen.getByRole('link', { name: 'Публичная страница' });
  expect(publicLink.query()).toBeNull();
  await actions.click();
  await expect.element(actions).toHaveAttribute('aria-expanded', 'true');
  await expect.element(publicLink).toBeVisible();
  expect(new URL(publicLink.element().getAttribute('href')!).hash).toBe('#/r/mangal');
  await expect.element(screen.getByRole('button', { name: 'Скопировать ссылку' })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(actions).toHaveAttribute('aria-expanded', 'false');
  await expect.element(actions).toHaveFocus();
  expect(publicLink.query()).toBeNull();
  await screen.getByRole('button', { name: 'Редактировать: Мангал', exact: true }).click();
  await expect.element(screen.getByRole('dialog', { name: 'Редактировать клиента' })).toBeVisible();
  await expect.element(screen.getByRole('textbox', { name: 'Название клиента' })).toHaveValue('Мангал');
});

test('distinguishes filtered results from an empty client base and names the create dialog without templates', async () => {
  await page.viewport(1024, 768);
  const screen = await admin('/admin/clients');
  const search = screen.getByRole('searchbox', { name: 'Поиск клиентов' });
  await search.fill('Ничего нет');
  await expect.element(screen.getByRole('heading', { name: 'Ничего не найдено' })).toBeVisible();
  await screen.getByRole('button', { name: 'Сбросить фильтры' }).click();
  await expect.element(search).toHaveValue('');
  await expect.element(screen.getByRole('button', { name: 'Редактировать: Мангал', exact: true })).toBeVisible();
  await screen.getByRole('button', { name: 'Добавить клиента', exact: true }).click();
  const dialog = screen.getByRole('dialog', { name: 'Добавить нового клиента' });
  await expect.element(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Закрыть', exact: true }).click();
  expect(dialog.query()).toBeNull();
});

test('shows an existing published catalog under Каталоги without a new-client flow', async () => {
  const screen = await admin('/admin/catalogs');
  await expect.element(screen.getByRole('heading', { name: 'Каталоги', exact: true })).toBeVisible();
  const actions = screen.getByRole('button', { name: 'Действия: Меню Мангал' });
  await actions.click();
  const publicLink = screen.getByRole('link', { name: 'Публичная страница' });
  await expect.element(publicLink).toBeVisible();
  expect(new URL(publicLink.element().getAttribute('href')!).hash).toBe('#/r/mangal');
  expect(screen.getByRole('button', { name: 'Добавить клиента' }).query()).toBeNull();
});
