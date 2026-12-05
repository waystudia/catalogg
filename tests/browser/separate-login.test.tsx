import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LoginPage } from '../../src/pages/login/LoginPage';
const mocks = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn() }));
vi.mock('../../src/shared/api/loginRedirectApi', () => ({ resolveUnifiedLogin: mocks.login }));
vi.mock('../../src/shared/api/clientAccountApi', async (original) => ({ ...await original<typeof import('../../src/shared/api/clientAccountApi')>(), registerClientAccount: mocks.register }));
test.each([['+70000000000','/profile'],['owner@example.com','/cafe/dashboard'],['driver@example.com','/driver'],['admin@example.com','/admin']])('combined identifier signs in %s',async(identifier,destination)=>{
 mocks.login.mockResolvedValue(destination);
 const target=destination==='/admin'?'/admin/clients':destination;
 const screen=await render(<MemoryRouter initialEntries={['/login']}><Routes><Route path="/login" element={<LoginPage/>}/><Route path={target} element={<h1>Нужный кабинет</h1>}/></Routes></MemoryRouter>);
 await screen.getByLabelText('Телефон или почта').fill(identifier);
 await screen.getByLabelText('Пароль',{exact:true}).fill('testpassword');
 await screen.getByRole('button',{name:'Войти',exact:true}).click();
 await expect.element(screen.getByRole('heading',{name:'Нужный кабинет'})).toBeVisible();
 expect(mocks.login).toHaveBeenLastCalledWith(identifier,'testpassword');
});
test('registration is a separate page and preserves required consents',async()=>{
 mocks.register.mockResolvedValue({accountId:'test',name:'Тест',phone:'+70000000000',expiresAt:''});
 const screen=await render(<MemoryRouter initialEntries={['/login']}><Routes><Route path="/login" element={<LoginPage/>}/><Route path="/register" element={<LoginPage/>}/><Route path="/profile" element={<h1>Профиль клиента</h1>}/></Routes></MemoryRouter>);
 await screen.getByRole('link',{name:'Зарегистрироваться',exact:true}).click();
 await expect.element(screen.getByRole('heading',{name:'Создать аккаунт'})).toBeVisible();
 await screen.getByLabelText('Имя',{exact:true}).fill('Тест');
 await screen.getByLabelText('Телефон',{exact:true}).fill('+70000000000');
 await screen.getByLabelText('Пароль',{exact:true}).fill('testpassword');
 await screen.getByRole('checkbox',{name:/Принимаю Пользовательское/}).click();
 await screen.getByRole('checkbox',{name:/Даю отдельное согласие/}).click();
 await screen.getByRole('button',{name:'Создать аккаунт',exact:true}).click();
 await expect.element(screen.getByRole('heading',{name:'Профиль клиента'})).toBeVisible();
 expect(mocks.register).toHaveBeenCalledWith(expect.objectContaining({acceptedAgreement:true,acceptedPersonalData:true,acceptedAdvertising:false}));
});
test('back from direct login falls back to profile',async()=>{
 const screen=await render(<MemoryRouter initialEntries={['/login']}><Routes><Route path="/login" element={<LoginPage/>}/><Route path="/profile" element={<h1>Профиль клиента</h1>}/></Routes></MemoryRouter>);
 await screen.getByRole('button',{name:'Назад',exact:true}).click();
 await expect.element(screen.getByRole('heading',{name:'Профиль клиента'})).toBeVisible();
});
