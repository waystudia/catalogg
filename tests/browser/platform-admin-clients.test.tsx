import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { PlatformAdminApp } from '../../src/pages/platform-admin/PlatformAdminApp';
import { ExactBackProvider } from '../../src/shared/ExactBackNavigation';
import type { ClientListParams, PlatformClient } from '../../src/shared/api/platformTypes';

const { createClient, processApplication } = vi.hoisted(() => ({
  createClient: vi.fn(async () => ({ clientId: 'new-client', catalogId: 'new-catalog', slug: 'testovoe-kafe', email: 'partner@example.test' })),
  processApplication: vi.fn(async () => {})
}));

vi.mock('../../src/shared/api/platformAdminApi', () => ({
  getPlatformAdminAccess: async () => ({ hasSession: true, isPlatformAdmin: true, email: 'admin@example.test' }),
  signOutPlatformAdmin: vi.fn()
}));

vi.mock('../../src/shared/api/templatesApi', async (original) => ({
  ...await original<object>(),
  getTemplateOptions: async () => [{
    templateVersionId: 'dbd34f92-ea7b-4f0e-b63e-a7e6bc788b71',
    templateKey: 'restaurant-modern',
    templateName: 'Ресторан',
    businessType: 'restaurant',
    version: 1,
    description: ''
  }]
}));

vi.mock('../../src/shared/api/partnerApplicationsApi', async (original) => ({
  ...await original<object>(),
  markPartnerApplicationProcessed: processApplication,
  getPartnerApplications: async () => ({
    total: 1,
    items: [{
      id: 'example-request',
      application_kind: 'restaurant',
      applicant_name: 'Тестовый владелец',
      applicant_email: 'partner@example.test',
      applicant_phone: '+70000000001',
      details: { businessName: 'Тестовое кафе', city: 'Грозный' },
      status: 'pending',
      created_at: '2026-11-29T12:00:00Z'
    }]
  })
}));

vi.mock('../../src/shared/api/clientsApi', async (original) => ({
  ...await original<object>(),
  createClient,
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
  const add = screen.getByRole('button', { name: 'Добавить клиента', exact: true });
  await expect.element(add).toBeVisible();
  const heading = screen.getByRole('heading', { name: 'Клиенты', exact: true }).element();
  const titleText = document.createRange();
  titleText.selectNodeContents(heading);
  expect(titleText.getClientRects().length).toBe(1);
  const addBounds = add.element().getBoundingClientRect();
  expect(addBounds.width).toBe(addBounds.height);
  expect(addBounds.width).toBeGreaterThanOrEqual(44);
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

test('shows incoming partner applications and opens the client onboarding action', async () => {
  await page.viewport(373, 619);
  const screen = await admin('/admin/partner-applications');
  await expect.element(screen.getByRole('heading', { name: 'Заявки партнёров', exact: true })).toBeVisible();
  await expect.element(screen.getByText('Тестовое кафе', { exact: true })).toBeVisible();
  await screen.getByRole('button', { name: 'Открыть профиль: Тестовое кафе' }).click();
  await screen.getByRole('button', { name: 'Создать клиента по заявке: Тестовое кафе' }).click();
  const dialog = screen.getByRole('dialog', { name: 'Добавить нового клиента' });
  await expect.element(dialog).toBeVisible();
  await expect.element(dialog.getByRole('textbox', { name: /название/i }).first()).toHaveValue('Тестовое кафе');
  await expect.element(dialog.getByRole('textbox', { name: /email/i })).toHaveValue('partner@example.test');
  const submit = dialog.getByRole('button', { name: 'Создать клиента', exact: true });
  await expect.element(submit).toBeDisabled();
  expect(processApplication).not.toHaveBeenCalled();
  await dialog.getByRole('checkbox', { name: /клиент дал согласие/i }).click();
  await submit.click();
  const result = screen.getByRole('dialog', { name: 'Клиент успешно создан' });
  await expect.element(result).toBeVisible();
  expect(createClient).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Тестовое кафе',
    email: 'partner@example.test',
    adminConsentConfirmed: true
  }));
  expect(processApplication).toHaveBeenCalledWith('example-request');
  const login = result.getByRole('link', { name: /login\?method=email/ });
  expect(new URL(login.element().getAttribute('href')!).hash).toBe('#/login?method=email');
});

test('distinguishes filtered results from an empty client base and names the create dialog', async () => {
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

test('admin Back restores the search from the previous section at 319px', async () => {
  await page.viewport(319, 619);
  const screen = await admin('/admin/clients');
  const search = screen.getByRole('searchbox', { name: 'Поиск клиентов' });
  await search.fill('Сохранённый поиск');
  await screen.getByRole('navigation', { name: 'Мобильное меню' }).getByRole('button', { name: 'Каталоги', exact: true }).click();
  await expect.element(screen.getByRole('heading', { name: 'Каталоги', exact: true })).toBeVisible();
  const back = screen.getByRole('button', { name: 'Назад', exact: true });
  await expect.element(back).toBeVisible();
  expect(back.element().getBoundingClientRect().width).toBe(44);
  await back.click();
  await expect.element(screen.getByRole('heading', { name: 'Клиенты', exact: true })).toBeVisible();
  await expect.element(search).toHaveValue('Сохранённый поиск');
});

test('admin Back appears on the dashboard only when there is a previous admin screen', async () => {
  await page.viewport(319, 619);
  const screen = await admin('/admin/clients');
  const back = screen.getByRole('button', { name: 'Назад', exact: true });
  const dashboard = screen.getByRole('heading', { name: 'Главная', exact: true });
  await back.click();
  await expect.element(dashboard).toBeVisible();
  expect(back.query()).toBeNull();
  const nav = screen.getByRole('navigation', { name: 'Мобильное меню' });
  await nav.getByRole('button', { name: 'Клиенты', exact: true }).click();
  await nav.getByRole('button', { name: 'Главная', exact: true }).click();
  await expect.element(dashboard).toBeVisible();
  await back.click();
  await expect.element(screen.getByRole('heading', { name: 'Клиенты', exact: true })).toBeVisible();
});
