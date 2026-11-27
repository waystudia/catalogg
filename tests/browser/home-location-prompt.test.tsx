import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ExactBackProvider } from '../../src/shared/ExactBackNavigation';
import { ClientPlatformApp } from '../../src/pages/client-platform/ClientPlatformApp';
import { useClientPlatformStore } from '../../src/features/client-platform/store';
import { clientPlatformSnapshot } from '../../src/features/client-platform/mockData';
import '../../src/pages/client-platform/client-platform.css';

vi.mock('../../src/shared/api/clientPlatformApi', async (original) => ({
  ...await original<object>(),
  getClientPlatformSnapshot: vi.fn(async () => clientPlatformSnapshot),
  getClientPlatformProductImages: vi.fn(async () => ({})),
  subscribeClientPlatformSnapshotRealtime: vi.fn(() => () => {})
}));

beforeEach(async () => {
  await page.viewport(373, 619);
  sessionStorage.removeItem('wayyaam:location-prompt-dismissed');
  sessionStorage.removeItem('wayyaam:client-navigation:v1');
  localStorage.setItem('wayyaam:pwa-install-guide-dismissed-until:v2', String(Number.MAX_SAFE_INTEGER));
  useClientPlatformStore.setState({ selectedCityId: '', orders: [] });
  vi.spyOn(navigator.geolocation, 'watchPosition').mockReturnValue(101);
  vi.spyOn(navigator.geolocation, 'clearWatch').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

function HistoryControls() {
  const navigate = useNavigate();
  return <><button type="button" onClick={() => navigate(-1)}>Назад браузера</button><button type="button" onClick={() => navigate(1)}>Вперёд браузера</button></>;
}
const home = () => render(<MemoryRouter><ExactBackProvider><Routes><Route path="/" element={<ClientPlatformApp />} /><Route path="/city" element={<h1>Выбор города</h1>} /></Routes><HistoryControls /></ExactBackProvider></MemoryRouter>);
const drag = (distance: number) => {
  const handle = document.querySelector('.location-prompt__handle')!;
  handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, isPrimary: true, button: 0, clientX: 160, clientY: 80 }));
  handle.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 1, isPrimary: true, clientX: 160, clientY: 80 + distance }));
  handle.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, isPrimary: true, clientX: 160, clientY: 80 + distance }));
};
const luminance = (rgb: number[]) => rgb.slice(0, 3).map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((total, value, index) => total + value * [.2126, .7152, .0722][index], 0);

test('keeps the real home geolocation action visible and legible at 373 by 619', async () => {
  const screen = await home();
  const button = screen.getByRole('button', { name: 'Разрешить геолокацию', exact: true });
  await expect.element(button).toBeVisible();
  const element = button.element();
  const style = getComputedStyle(element);
  const bg = (style.backgroundColor.match(/[\d.]+/g) || []).map(Number);
  const color = (style.color.match(/[\d.]+/g) || []).map(Number);
  const alpha = bg[3] ?? 1;
  const background = bg.slice(0, 3).map(value => value * alpha + 255 * (1 - alpha));
  const values = [luminance(background), luminance(color)].sort((a, b) => a - b);
  expect((values[1] + .05) / (values[0] + .05)).toBeGreaterThanOrEqual(4.5);
  const bounds = element.getBoundingClientRect();
  expect(bounds.height).toBeGreaterThanOrEqual(44);
  expect(bounds.top).toBeGreaterThanOrEqual(0);
  expect(bounds.bottom).toBeLessThanOrEqual(619);
  expect(bounds.right).toBeLessThanOrEqual(373);
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
});

test('dismisses the sheet with a downward handle swipe without selecting a city or requesting location', async () => {
  const screen = await home();
  await expect.element(screen.getByRole('dialog', { name: 'Найдём заведения рядом' })).toBeVisible();
  drag(180);
  await expect.element(screen.getByRole('dialog', { name: 'Найдём заведения рядом' })).not.toBeInTheDocument();
  expect(useClientPlatformStore.getState().selectedCityId).toBe('');
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
});

test('keeps short pulls open and offers an accessible close action', async () => {
  const screen = await home();
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  drag(20);
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  await screen.getByRole('button', { name: 'Закрыть окно геолокации' }).click();
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
});

test('closes with Escape and remembers only this tab dismissal on a fresh home mount', async () => {
  const screen = await home();
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  await screen.unmount();
  const next = await home();
  await expect.element(next.getByRole('link', { name: /Выбрать город/ }).first()).toBeVisible();
  expect(next.getByRole('dialog').query()).toBeNull();
  expect(useClientPlatformStore.getState().selectedCityId).toBe('');
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
});

test('allows backdrop dismissal without treating dialog clicks as dismissal or permission', async () => {
  const screen = await home();
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  screen.getByRole('heading', { name: 'Найдём заведения рядом' }).element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(screen.getByRole('dialog').query()).not.toBeNull();
  (document.querySelector('.location-prompt-backdrop') as HTMLElement).click();
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
});

test('requests location only on its explicit action and preserves manual city selection', async () => {
  const screen = await home();
  await screen.getByRole('button', { name: 'Разрешить геолокацию', exact: true }).click();
  expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(1);
  await screen.getByRole('button', { name: 'Выбрать город вручную' }).click();
  await expect.element(screen.getByRole('heading', { name: 'Выбор города' })).toBeVisible();
  expect(navigator.geolocation.watchPosition).toHaveBeenCalledTimes(1);
  expect(navigator.geolocation.clearWatch).toHaveBeenCalledWith(101);
});

test('dismisses through the real touch gesture handlers used by mobile Safari', async () => {
  const screen = await home();
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  const handle = document.querySelector('.location-prompt__handle')!;
  const start = new Touch({ identifier: 7, target: handle, clientX: 160, clientY: 80 });
  const end = new Touch({ identifier: 7, target: handle, clientX: 160, clientY: 260 });
  handle.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [start], changedTouches: [start] }));
  handle.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [end], changedTouches: [end] }));
  handle.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [end] }));
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
});

test('keeps actions reachable inside the sheet on a short 319 by 430 viewport', async () => {
  await page.viewport(319, 430);
  const screen = await home();
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  const dialog = screen.getByRole('dialog').element();
  const bounds = dialog.getBoundingClientRect();
  expect(bounds.top).toBeGreaterThanOrEqual(0);
  expect(bounds.bottom).toBeLessThanOrEqual(430);
  expect(bounds.width).toBeLessThanOrEqual(319);
  dialog.scrollTop = dialog.scrollHeight;
  const action = screen.getByRole('button', { name: 'Выбрать город вручную' }).element().getBoundingClientRect();
  expect(action.top).toBeGreaterThanOrEqual(0);
  expect(action.bottom).toBeLessThanOrEqual(430);
  expect(navigator.geolocation.watchPosition).not.toHaveBeenCalled();
});


test('cancels a pending watch on browser Back and restores an enabled action on Forward', async () => {
  let lateSuccess: PositionCallback | undefined;
  vi.mocked(navigator.geolocation.watchPosition).mockImplementationOnce((success) => { lateSuccess = success; return 101; });
  const screen = await home();
  await screen.getByRole('button', { name: 'Разрешить геолокацию', exact: true }).click();
  await expect.element(screen.getByRole('button', { name: 'Определяем место...' })).toBeDisabled();
  screen.getByRole('button', { name: 'Назад браузера' }).element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
  screen.getByRole('button', { name: 'Вперёд браузера' }).element().dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await expect.element(screen.getByRole('dialog')).toBeVisible();
  await expect.element(screen.getByRole('button', { name: 'Разрешить геолокацию', exact: true })).toBeEnabled();
  lateSuccess?.({ coords: { latitude: 43.3, longitude: 45.7, accuracy: 100 } } as GeolocationPosition);
  expect(useClientPlatformStore.getState().selectedCityId).toBe('');
  expect(navigator.geolocation.clearWatch).toHaveBeenCalledWith(101);
});
