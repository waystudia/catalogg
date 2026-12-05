import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { ProfilePage } from '../../src/pages/client-platform/ClientPlatformApp';
import { ClientAccountDetailsPage } from '../../src/pages/client-platform/ClientAccountDetailsPage';
import { useClientPlatformStore } from '../../src/features/client-platform/store';
const mocks = vi.hoisted(() => ({ update: vi.fn(), restore: vi.fn() }));
const session = { accountId:'qa-profile', name:'Амина', phone:'+70000000000', expiresAt:'' };
vi.mock('../../src/shared/api/clientAccountApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../src/shared/api/clientAccountApi')>(),
  restoreClientAccountSession: mocks.restore,
  updateClientAccountDetails: mocks.update
}));
beforeEach(() => { mocks.update.mockReset(); mocks.restore.mockReset().mockResolvedValue(session); });
function LoginDestination(){const location=useLocation();return <h1>Вход {new URLSearchParams(location.search).get('returnTo')}</h1>;}
const mount = (path = '/profile/account') => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[path]}><Routes><Route path="/profile" element={<ProfilePage />} /><Route path="/profile/account/*" element={<ClientAccountDetailsPage />} /><Route path="/login" element={<LoginDestination />} /></Routes></MemoryRouter></QueryClientProvider>);
test('profile opens an overview of three editable rows without a save button', async () => {
  const screen = await mount('/profile');
  await screen.getByRole('link',{name:'Открыть личные данные'}).click();
  await expect.element(screen.getByRole('link',{name:'Изменить имя',exact:true})).toBeVisible();
  await expect.element(screen.getByRole('link',{name:'Изменить номер телефона',exact:true})).toBeVisible();
  await expect.element(screen.getByRole('link',{name:'Изменить пароль',exact:true})).toBeVisible();
  await expect.element(screen.getByRole('button',{name:'Сохранить',exact:true})).not.toBeInTheDocument();
  await expect.element(screen.getByRole('textbox')).not.toBeInTheDocument();
});
test('name editor saves only name and returns to the overview with refreshed data', async () => {
  const screen = await mount();
  await screen.getByRole('link',{name:'Изменить имя',exact:true}).click();
  await screen.getByLabelText('Имя',{exact:true}).fill('Амина QA');
  mocks.update.mockResolvedValueOnce({...session,name:'Амина QA'});
  await screen.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.element(screen.getByText('Имя сохранено')).toBeVisible();
  expect(mocks.update).toHaveBeenCalledWith({name:'Амина QA',phone:session.phone});
  await expect.element(screen.getByRole('link',{name:'Изменить имя',exact:true})).toHaveTextContent('Амина QA');
  expect(useClientPlatformStore.getState().profile).toMatchObject({name:'Амина QA',phone:session.phone});
});
test('phone editor requires current password and handles a rejected save before retry', async () => {
  const screen = await mount();
  await screen.getByRole('link',{name:'Изменить номер телефона',exact:true}).click();
  await screen.getByLabelText('Номер телефона',{exact:true}).fill('+70000000001');
  await screen.getByLabelText('Текущий пароль',{exact:true}).fill('qa-current');
  mocks.update.mockRejectedValueOnce(new Error('Текущий пароль указан неверно.'));
  await screen.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.element(screen.getByRole('alert')).toHaveTextContent('Текущий пароль указан неверно.');
  await expect.element(screen.getByLabelText('Номер телефона',{exact:true})).toHaveValue('+70000000001');
  mocks.update.mockResolvedValueOnce({...session,phone:'+70000000001'});
  await screen.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.element(screen.getByText('Номер телефона сохранён')).toBeVisible();
  expect(mocks.update).toHaveBeenLastCalledWith({name:session.name,phone:'+70000000001',currentPassword:'qa-current'});
});
test('password editor checks confirmation, saves and clears credentials when reopened', async () => {
  const screen = await mount();
  await screen.getByRole('link',{name:'Изменить пароль',exact:true}).click();
  await screen.getByLabelText('Текущий пароль',{exact:true}).fill('qa-current');
  await screen.getByLabelText('Новый пароль',{exact:true}).fill('qa-new-value');
  await screen.getByLabelText('Повторите новый пароль',{exact:true}).fill('qa-different');
  await screen.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.element(screen.getByRole('alert')).toHaveTextContent('Новые пароли не совпадают.');
  expect(mocks.update).not.toHaveBeenCalled();
  await screen.getByLabelText('Повторите новый пароль',{exact:true}).fill('qa-new-value');
  mocks.update.mockResolvedValueOnce(session);
  await screen.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.element(screen.getByText('Пароль изменён')).toBeVisible();
  expect(mocks.update).toHaveBeenCalledWith({name:session.name,phone:session.phone,currentPassword:'qa-current',newPassword:'qa-new-value'});
  await screen.getByRole('link',{name:'Изменить пароль',exact:true}).click();
  await expect.element(screen.getByLabelText('Новый пароль',{exact:true})).toHaveValue('');
  await expect.element(screen.getByLabelText('Текущий пароль',{exact:true})).toHaveValue('');
});
test('direct editor entry with an expired session preserves the login return path', async () => {
  mocks.restore.mockResolvedValueOnce(null);
  const screen = await mount('/profile/account/password');
  await expect.element(screen.getByRole('heading')).toHaveTextContent('Вход /profile/account/password');
});
