import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { OwnerEmailLoginPage } from '../../src/pages/login/OwnerEmailLoginPage';

const { redeemOwnerLoginEmail } = vi.hoisted(() => ({
  redeemOwnerLoginEmail: vi.fn<(token: string) => Promise<string>>(async () => { throw new Error('Ссылка устарела или уже использована.'); })
}));
vi.mock('../../src/shared/supabase', () => ({ redeemOwnerLoginEmail }));

test('a link preview does not redeem the code; explicit confirmation removes it from the address', async () => {
  const router = createMemoryRouter([{ path: '/owner-login', element: <OwnerEmailLoginPage /> }], {
    initialEntries: ['/owner-login?token_hash=mock-token-for-owner-login']
  });
  const screen = await render(<RouterProvider router={router} />);
  const open = screen.getByRole('button', { name: 'Открыть кабинет', exact: true });
  await expect.element(open).toBeVisible();
  expect(redeemOwnerLoginEmail).not.toHaveBeenCalled();
  await open.click();
  await expect.element(screen.getByRole('alert')).toHaveTextContent('Ссылка устарела или уже использована.');
  expect(router.state.location.search).toBe('');
  expect(redeemOwnerLoginEmail).toHaveBeenCalledExactlyOnceWith('mock-token-for-owner-login');
  await expect.element(screen.getByRole('link', { name: 'Войти с паролем' })).toBeVisible();
});
