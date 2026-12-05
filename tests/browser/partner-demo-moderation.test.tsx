import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { ExactBackProvider } from '../../src/shared/ExactBackNavigation';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PartnerApplicationsPage } from '../../src/pages/platform-admin/PartnerApplicationsPage';
import * as applications from '../../src/shared/api/partnerApplicationsApi';
import * as demo from '../../src/shared/api/partnerDemoApi';
vi.mock('../../src/shared/api/partnerApplicationsApi', async (original) => ({ ...await original<typeof applications>(), getPartnerApplications: vi.fn() }));
vi.mock('../../src/shared/api/partnerDemoApi', () => ({ reviewPartnerDemo: vi.fn() }));
const application = () => ({ id: 'demo-app', application_kind: 'courier' as const, applicant_name: 'Тестовый Курьер', applicant_phone: '+70000000030', applicant_email: 'qa@example.com', details: { city: 'Грозный', workAreas: ['Аргун'], vehicleBrand: 'Тест', vehicleModel: 'QA' }, status: 'pending' as const, created_at: '2026-11-30', demo_user_id: 'test-user' });
async function mount() {
 vi.mocked(applications.getPartnerApplications).mockResolvedValue({ items: [application()], total: 1 });
 vi.mocked(demo.reviewPartnerDemo).mockResolvedValue(undefined);
 return render(<MemoryRouter><ExactBackProvider><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PartnerApplicationsPage onCreate={vi.fn()} /></QueryClientProvider></ExactBackProvider></MemoryRouter>);
}
test('admin approves the existing account and sees transport and territories', async () => {
 const screen = await mount();
 await expect.element(screen.getByRole('table', { name: 'Входящие заявки' })).toBeVisible();
 await expect.element(screen.getByRole('columnheader', { name: 'Транспорт' })).toBeVisible();
 await expect.element(screen.getByRole('cell', { name: 'Тест QA', exact: true })).toBeVisible();
 await expect.element(screen.getByRole('cell', { name: 'Аргун', exact: true })).toBeVisible();
 await screen.getByRole('button', { name: 'Открыть профиль: Тестовый Курьер' }).click();
 await expect.element(screen.getByRole('dialog', { name: 'Профиль заявителя' })).toBeVisible();
 await screen.getByRole('button', { name: 'Одобрить и открыть рабочий кабинет' }).click();
 expect(demo.reviewPartnerDemo).toHaveBeenCalledWith('demo-app', 'approved');
});
test('rejection requires explicit in-product confirmation before deleting the account', async () => {
 const screen = await mount();
 vi.mocked(demo.reviewPartnerDemo).mockClear();
 await screen.getByRole('button', { name: 'Открыть профиль: Тестовый Курьер' }).click();
 await screen.getByRole('button', { name: 'Отклонить и удалить аккаунт' }).click();
 expect(demo.reviewPartnerDemo).not.toHaveBeenCalled();
 await screen.getByRole('button', { name: 'Подтвердить отклонение и удалить аккаунт' }).click();
 expect(demo.reviewPartnerDemo).toHaveBeenCalledWith('demo-app', 'rejected');
});

test('closing an applicant profile returns to the unchanged list', async () => {
 const screen = await mount();
 await screen.getByRole('button', { name: 'Открыть профиль: Тестовый Курьер' }).click();
 await expect.element(screen.getByRole('dialog', { name: 'Профиль заявителя' })).toBeVisible();
 await screen.getByRole('button', { name: 'Назад к списку' }).click();
 await expect.poll(() => screen.getByRole('dialog', { name: 'Профиль заявителя' }).elements().length).toBe(0);
 await expect.element(screen.getByRole('table', { name: 'Входящие заявки' })).toBeVisible();
});
