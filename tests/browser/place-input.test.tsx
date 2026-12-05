import { expect, test, vi } from 'vitest';
import { ClientGeographyFields } from '../../src/pages/platform-admin/ClientGeographyFields';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { MemoryRouter } from 'react-router-dom';
import { PlaceInput } from '../../src/shared/PlaceInput';
import { PartnerApplicationFlow } from '../../src/features/partner-registration-preview/PartnerApplicationFlow';

test('finds villages with their district and allows an unlisted settlement', async () => {
  const screen = await render(<label>Место<PlaceInput name="place" /></label>);
  const input = screen.getByRole('combobox', { name: 'Место' });
  await input.fill('цоци ю');
  await screen.getByRole('option', { name: /Цоци-Юрт.*Курчалоевский/ }).click();
  await expect.element(input).toHaveValue('Цоци-Юрт');
  await input.fill('Мой населённый пункт');
  await expect.element(input).toHaveValue('Мой населённый пункт');
  await expect.element(screen.getByRole('status')).toHaveTextContent(/Можно оставить/);
});

test('business step never reuses owner name and preserves its own name and village on Back', async () => {
  const screen = await render(<MemoryRouter><PartnerApplicationFlow kind="shop" /></MemoryRouter>);
  await screen.getByLabelText('Имя и фамилия').fill('Тестовый владелец');
  await screen.getByLabelText('Телефон', { exact: true }).fill('+79000000000');
  await screen.getByLabelText('Почта').fill('owner@example.test');
  await screen.getByLabelText('Пароль', { exact: true }).fill('ExamplePass123');
  await screen.getByRole('checkbox').click();
  await screen.getByRole('button', { name: /Продолжить/ }).click();
  const name = screen.getByLabelText('Название бизнеса');
  await expect.element(name).toHaveValue('');
  await expect.element(name).toHaveAttribute('placeholder', 'Например: Финик');
  await name.fill('Финик');
  const place = screen.getByRole('combobox', { name: 'Населённый пункт бизнеса' });
  await place.fill('Цоци');
  await screen.getByRole('option', { name: /Цоци-Юрт/ }).click();
  await screen.getByRole('button', { name: 'Назад', exact: true }).click();
  await expect.element(screen.getByLabelText('Имя и фамилия')).toHaveValue('Тестовый владелец');
  await screen.getByRole('button', { name: /Продолжить/ }).click();
  await expect.element(screen.getByLabelText('Название бизнеса')).toHaveValue('Финик');
  await expect.element(screen.getByRole('combobox', { name: 'Населённый пункт бизнеса' })).toHaveValue('Цоци-Юрт');
});

test('keyboard selection starts at the last option with ArrowUp and Escape closes suggestions', async () => {
  const screen = await render(<label>Место<PlaceInput places={['Моё А', 'Моё Б']} /></label>);
  const input = screen.getByRole('combobox', { name: 'Место' });
  await input.fill('мое');
  await userEvent.keyboard('{ArrowUp}{Enter}');
  await expect.element(input).toHaveValue('Моё Б');
  await input.fill('Цоци');
  await expect.element(screen.getByRole('option', { name: /Цоци-Юрт/ })).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(input).toHaveAttribute('aria-expanded', 'false');
});

test('opens suggestions above a low field without overflowing a narrow screen', async () => {
  await page.viewport(319, 430);
  try {
    const screen = await render(<label style={{ position: 'fixed', bottom: 20, left: 12, right: 12 }}>Место<PlaceInput style={{ height: 44 }} /></label>);
    const input = screen.getByRole('combobox', { name: 'Место' });
    await input.fill('Цоци');
    await expect.element(screen.getByRole('option', { name: /Цоци-Юрт/ })).toBeVisible();
    const field = input.element().getBoundingClientRect();
    const list = screen.getByRole('listbox').element().getBoundingClientRect();
    expect(list.bottom).toBeLessThanOrEqual(field.top);
    expect(list.left).toBeGreaterThanOrEqual(0);
    expect(list.right).toBeLessThanOrEqual(319);
  } finally { await page.viewport(1280, 720); }
});

test('typing a primary place does not clear the existing delivery zones', async () => {
  const changeCity = vi.fn();
  const changeZones = vi.fn();
  const screen = await render(<ClientGeographyFields primaryCity="Грозный" selectedSettlements={['Цоци-Юрт']}
    settlements={[{ id: 'coverage', cityName: 'Грозный', settlementName: 'Цоци-Юрт', isActive: true, createdAt: '' }]}
    onPrimaryCityChange={changeCity} onSelectedSettlementsChange={changeZones} />);
  const input = screen.getByRole('combobox', { name: /Основной город/ });
  await input.fill('Цоци');
  expect(changeZones).not.toHaveBeenCalled();
  await expect.element(screen.getByRole('checkbox', { name: 'Цоци-Юрт' })).toBeChecked();
  await input.fill('Грозный');
  await userEvent.keyboard('{Tab}');
  expect(changeCity).toHaveBeenCalledWith('Грозный');
  expect(changeZones).toHaveBeenCalledWith(['Цоци-Юрт']);
});
