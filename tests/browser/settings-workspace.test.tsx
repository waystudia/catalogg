import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { restaurant, categories, products, themeSettings } from '../../src/data/catalog';
import { ProfileSettings } from '../../src/features/restaurant-settings/ProfileSettings';
import { ExistingRestaurantSettingsPage } from '../../src/features/restaurant-admin/ExistingRestaurantSettingsPage';
import { defaultRestaurantDeliverySettings } from '../../src/features/restaurant-settings';
import { PhotoQualitySettingsScreen } from '../../src/features/design-settings/PhotoQualitySettingsScreen';
import { DEFAULT_PHOTO_QUALITY_SETTINGS } from '../../src/shared/photoQuality';
import { expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { SettingsWorkspace } from '../../src/features/restaurant-settings/SettingsWorkspace';
import { PaymentSettingsCard } from '../../src/features/restaurant-settings/PaymentSettingsCard';
import { defaultPaymentSettings } from '../../src/shared/paymentSettings';
import '../../src/app/styles.css';
import '../../src/features/restaurant-settings/styles.css';

const items = [{id:'profile',label:'Профиль'}, {id:'categories',label:'Категории и зал'}];
test('settings use desktop space and a labelled compact section selector on phones', async () => {
  await page.viewport(1280,800);
  const navigate=vi.fn();
  const screen=await render(<div className="app-shell app-shell--settings"><SettingsWorkspace items={items} active="categories" onNavigate={navigate}><main className="category-settings-screen"><h1>Параметры и категории</h1></main></SettingsWorkspace></div>);
  await screen.getByRole('navigation',{name:'Настройки заведения'}).getByRole('button',{name:'Раздел: Профиль',exact:true}).click();
  expect(navigate).toHaveBeenCalledWith('profile');
  const wide=document.querySelector('.category-settings-screen')!.getBoundingClientRect();
  expect(wide.width).toBeGreaterThan(700);
  await page.viewport(319,619);
  await expect.element(screen.getByRole('combobox',{name:'Раздел настроек'})).toBeVisible();
  await screen.getByRole('combobox',{name:'Раздел настроек'}).selectOptions('profile');
  expect(navigate).toHaveBeenLastCalledWith('profile');
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(319);
  await page.viewport(1280,720);
});
test('payment save waits for server and retains a failed draft for retry', async () => {
  let reject!: (e:Error)=>void;
  const onSave=vi.fn(()=>new Promise<void>((_,r)=>{reject=r;}));
  const screen=await render(<PaymentSettingsCard slug="qa" settings={defaultPaymentSettings} onSave={onSave}/>);
  await screen.getByLabelText('Банк',{exact:true}).fill('Тестовый банк');
  await screen.getByRole('button',{name:'Сохранить платежи'}).click();
  await expect.element(screen.getByRole('button',{name:'Сохраняем…'})).toBeDisabled();
  reject(new Error('Сеть недоступна'));
  await expect.element(screen.getByRole('alert')).toHaveTextContent('Сеть недоступна');
  await expect.element(screen.getByLabelText('Банк',{exact:true})).toHaveValue('Тестовый банк');
  await expect.element(screen.getByRole('button',{name:'Сохранить платежи'})).toBeEnabled();
});

test('profile save reports server failure and allows retry with the same name', async () => {
  const screen=await render(<ProfileSettings restaurant={restaurant} onSave={vi.fn().mockRejectedValue(new Error('offline'))}/>);
  await screen.getByLabelText('Название ресторана',{exact:true}).fill('Проверка профиля');
  await screen.getByRole('button',{name:'Сохранить изменения',exact:true}).click();
  await expect.element(screen.getByRole('alert')).toHaveTextContent('Не удалось сохранить профиль');
  await expect.element(screen.getByLabelText('Название ресторана',{exact:true})).toHaveValue('Проверка профиля');
});
test('photo processing exposes its switch and handles failed saving',async()=>{
  const screen=await render(<PhotoQualitySettingsScreen products={products} value={DEFAULT_PHOTO_QUALITY_SETTINGS} onSave={vi.fn().mockRejectedValue(new Error('offline'))}/>);
  await expect.element(screen.getByRole('switch',{name:'Автоматическая обработка фотографий'})).toBeVisible();
  await screen.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.element(screen.getByRole('alert')).toHaveTextContent('Не удалось сохранить обработку фотографий');
});
test('owner settings sections fit desktop and phone, category edit saves real fields',async()=>{
  const save=vi.fn();
  const props={catalogSlug:'qa',restaurant,categories,cabins:[],tags:[],products,theme:themeSettings,photoQuality:DEFAULT_PHOTO_QUALITY_SETTINGS,paymentSettings:defaultPaymentSettings,deliverySettings:defaultRestaurantDeliverySettings,onSaveRestaurant:vi.fn(),onSaveCategories:save,onSaveCabins:vi.fn(),onSaveTags:vi.fn(),onSaveTheme:vi.fn(),onSavePhotoQuality:vi.fn(),onSavePayments:vi.fn(),onSaveDelivery:vi.fn(),onImport:vi.fn(),onSignOut:vi.fn()};
  const query=new QueryClient({defaultOptions:{queries:{retry:false}}});
  query.setQueryData(['delivery-settlements-public'],[]);
  const screen=await render(<QueryClientProvider client={query}><ExistingRestaurantSettingsPage {...props}/></QueryClientProvider>);
  for(const width of [1280,319]) {
    await page.viewport(width,800);
    for(const section of ['profile','categories','design','payments','backup','delivery']) {
      if(width===319) await screen.getByRole('combobox',{name:'Раздел настроек',exact:true}).selectOptions(section);
      else await screen.getByRole('navigation',{name:'Настройки заведения'}).getByRole('button',{name:({profile:'Раздел: Профиль',categories:'Раздел: Категории и зал',design:'Раздел: Дизайн и фотографии',payments:'Раздел: Платежи',backup:'Раздел: Импорт и экспорт',delivery:'Раздел: Доставка и заказы'} as Record<string,string>)[section],exact:true}).click();
      expect(document.documentElement.scrollWidth,`${section} at ${width}`).toBeLessThanOrEqual(width);
    }
  }
  await screen.getByRole('combobox',{name:'Раздел настроек'}).selectOptions('categories');
  await screen.getByRole('button',{name:categories[0].name,exact:false}).first().click();
  await screen.getByLabelText('Название категории').fill('Новая кухня');
  await expect.element(screen.getByPlaceholder('Описание категории')).not.toBeInTheDocument();
  await screen.getByRole('button',{name:'Сохранить изменения',exact:true}).click();
  expect(save).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({name:'Новая кухня'})]));
  await page.viewport(1280,720);
});

test('a settings panel nested beside another sidebar keeps category cards readable', async () => {
  await page.viewport(1100,800);
  await render(<div style={{width:820,maxWidth:'100%'}}><SettingsWorkspace items={items} active="categories" onNavigate={vi.fn()}><main className="category-settings-screen"><div className="category-list"><button>Очень длинное название категории</button><button>Вторая категория</button></div></main></SettingsWorkspace></div>);
  const grid=document.querySelector('.category-list')!;
  expect(getComputedStyle(grid).gridTemplateColumns.split(' ').length).toBe(1);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(1100);
  await page.viewport(1280,720);
});
