import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { MemoryRouter } from 'react-router-dom';
import { LoginPage } from '../../src/pages/login/LoginPage';
test('dedicated login has one phone or email field and separate registration link', async () => {
 const screen=await render(<MemoryRouter initialEntries={['/login']}><LoginPage/></MemoryRouter>);
 await expect.element(screen.getByRole('heading',{name:'Вход в аккаунт'})).toBeVisible();
 await expect.element(screen.getByLabelText('Телефон или почта')).toBeVisible();
 await expect.element(screen.getByLabelText('Пароль',{exact:true})).toBeVisible();
 await expect.element(screen.getByRole('link',{name:'Зарегистрироваться'})).toBeVisible();
 await expect.element(screen.getByRole('button',{name:'Назад'})).toBeVisible();
});
