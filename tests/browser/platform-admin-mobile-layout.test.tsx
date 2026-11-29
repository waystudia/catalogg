import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PlatformAdminApp } from '../../src/pages/platform-admin/PlatformAdminApp';
import { ExactBackProvider } from '../../src/shared/ExactBackNavigation';
import '../../src/pages/platform-admin/platform-admin.css';

vi.mock('../../src/shared/api/platformAdminApi', async (original) => ({
  ...await original<object>(),
  getPlatformAdminAccess: async () => ({ hasSession: true, isPlatformAdmin: true, email: 'admin@example.test' })
}));

vi.mock('../../src/shared/api/templatesApi', async (original) => ({
  ...await original<object>(),
  getTemplateOptions: async () => []
}));

test('keeps the More menu usable in a short viewport and returns keyboard focus on Escape', async () => {
  await page.viewport(319, 430);
  try {
    const screen = await render(
      <MemoryRouter initialEntries={['/admin/import-export']}>
        <ExactBackProvider>
          <Routes><Route path="/admin/*" element={<PlatformAdminApp />} /></Routes>
        </ExactBackProvider>
      </MemoryRouter>
    );
    const trigger = screen.getByRole('button', { name: 'Ещё', exact: true });
    await expect.element(trigger).toBeVisible();
    const triggerElement = trigger.element();
    const settings = screen.getByRole('button', { name: 'Настройки', exact: true }).element();
    const settingsBounds = settings.getBoundingClientRect();
    const iconBounds = settings.querySelector('svg')!.getBoundingClientRect();
    expect(settingsBounds.width).toBe(44);
    expect(settingsBounds.height).toBe(44);
    expect(iconBounds.left + iconBounds.width / 2).toBeCloseTo(settingsBounds.left + 22);
    expect(iconBounds.top + iconBounds.height / 2).toBeCloseTo(settingsBounds.top + 22);
    await trigger.click();
    const menu = screen.getByRole('dialog', { name: 'Ещё' });
    await expect.element(menu).toBeVisible();
    expect(triggerElement.getAttribute('aria-expanded')).toBe('true');
    const close = menu.getByRole('button', { name: 'Закрыть меню' });
    await expect.element(close).toHaveFocus();
    const last = menu.getByRole('button', { name: 'Журнал действий' });
    last.element().scrollIntoView({ block: 'nearest' });
    const closeBounds = close.element().getBoundingClientRect();
    expect(closeBounds.height).toBeGreaterThanOrEqual(44);
    expect(closeBounds.top).toBeGreaterThanOrEqual(0);
    expect(last.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(430);
    await userEvent.keyboard('{Escape}');
    await expect.element(menu).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
  } finally {
    await page.viewport(414, 896);
  }
});

test('keeps client controls, revenue, and status badges compact at 319px', async () => {
  await page.viewport(319, 613);

  try {
    await render(
      <main className="platform-page clients-page">
        <section className="restaurant-revenue-summary">
          <header>
            <h2>Рестораны по выручке</h2>
            <strong>11 130 ₽</strong>
          </header>
        </section>

        <section className="client-filters">
          <label className="search-field">
            <svg aria-hidden="true" />
            <input aria-label="Поиск клиентов" placeholder="Поиск клиентов..." />
          </label>
          <button type="button">Фильтр</button>
        </section>

        <article className="client-card">
          <div className="client-card__meta">
            <span className="status-badge status-badge--active">Активен</span>
            <span className="publish-badge is-published"><span />Опубликован</span>
          </div>
        </article>
      </main>
    );

    const filters = document.querySelector<HTMLElement>('.client-filters')!;
    const search = document.querySelector<HTMLInputElement>('.search-field input')!;
    const revenue = document.querySelector<HTMLElement>('.restaurant-revenue-summary strong')!;
    const status = document.querySelector<HTMLElement>('.status-badge')!;

    expect(search.getBoundingClientRect().right).toBeLessThanOrEqual(filters.getBoundingClientRect().right);
    expect(getComputedStyle(revenue).whiteSpace).toBe('nowrap');
    expect(revenue.getBoundingClientRect().height).toBeLessThan(30);
    expect(getComputedStyle(status).display).toBe('flex');
    expect(getComputedStyle(status).alignItems).toBe('center');
    expect(getComputedStyle(status).marginTop).toBe('0px');
  } finally {
    await page.viewport(414, 896);
  }
});
