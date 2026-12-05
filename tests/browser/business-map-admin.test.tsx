import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { PlatformBusinessMapPage } from '../../src/features/platform-admin-map/PlatformBusinessMapPage';
const mocks=vi.hoisted(()=>({get:vi.fn(),resolve:vi.fn(),save:vi.fn()}));
vi.mock('../../src/shared/api/businessMapApi',()=>({getAdminMapBusinesses:mocks.get,resolveBusinessMapLink:mocks.resolve,saveMapBusiness:mocks.save}));
vi.mock('../../src/shared/DeliveryMapPicker',()=>({DeliveryMapPicker:({onChange}:{onChange:(p:{lat:number;lng:number})=>void})=><button type="button" onClick={()=>onChange({lat:43.33,lng:45.7})}>Выбрать тестовую точку</button>}));
const row={catalog_id:'qa',slug:'qa',name:'QA заведение',status:'published',logo_url:'',catalog_logo_url:'',description:'Из каталога',custom_description:'',custom_logo_url:'',address:'QA адрес',source_url:'',lat:null,lng:null,is_visible:true,has_override:false};
beforeEach(()=>{mocks.get.mockReset().mockResolvedValue([row]);mocks.resolve.mockReset();mocks.save.mockReset().mockResolvedValue(undefined);});
async function mount(){const screen=await render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><PlatformBusinessMapPage/></QueryClientProvider>);await screen.getByRole('button',{name:/QA заведение/}).click();return screen;}
test('link preview saves the catalog-bound point and refreshes the list',async()=>{
 const screen=await mount();mocks.resolve.mockResolvedValueOnce({lat:43.33,lng:45.7,accuracy:'point',source:'yandex-business'});
 await screen.getByLabelText('Ссылка на Яндекс Карты или WayYaam').fill('https://yandex.ru/maps/org/qa/123/');
 await screen.getByRole('button',{name:'Найти точку по ссылке',exact:true}).click();
 await expect.element(screen.getByText('Точка: 43.330000, 45.700000')).toBeVisible();
 mocks.get.mockResolvedValue([{...row,lat:43.33,lng:45.7}]);
 await screen.getByRole('button',{name:'Сохранить на карте',exact:true}).click();
 await expect.element(screen.getByText('Изменения карты сохранены')).toBeVisible();
 expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({catalog_id:'qa',lat:43.33,lng:45.7,is_visible:true,source_url:'https://yandex.ru/maps/org/qa/123/'}),undefined);
 await expect.element(screen.getByText('На карте',{exact:true})).toBeVisible();
});
test('center-only links require confirmation, then the point can be saved',async()=>{
 const screen=await mount();mocks.resolve.mockResolvedValue({lat:43.33,lng:45.7,accuracy:'center',source:'yandex-center'});
 await screen.getByLabelText('Ссылка на Яндекс Карты или WayYaam').fill('https://yandex.ru/maps/?ll=45.7,43.33');
 await screen.getByRole('button',{name:'Найти точку по ссылке',exact:true}).click();
 await expect.element(screen.getByLabelText('Подтверждаю положение точки')).toBeVisible();
 await screen.getByRole('button',{name:'Сохранить на карте',exact:true}).click();
 expect(mocks.save).not.toHaveBeenCalled();
 await screen.getByLabelText('Подтверждаю положение точки').click();
 await screen.getByRole('button',{name:'Сохранить на карте',exact:true}).click();
 await expect.element(screen.getByText('Изменения карты сохранены')).toBeVisible();
});
test('failed link keeps the editor usable and manual selection replaces the source',async()=>{
 const screen=await mount();mocks.resolve.mockRejectedValue(new Error('Не удалось найти точку.'));
 await screen.getByLabelText('Ссылка на Яндекс Карты или WayYaam').fill('https://yandex.ru/maps/-/bad');
 await screen.getByRole('button',{name:'Найти точку по ссылке',exact:true}).click();
 await expect.element(screen.getByRole('alert')).toHaveTextContent('Не удалось найти точку.');
 await screen.getByRole('button',{name:'Выбрать тестовую точку',exact:true}).click();
 await screen.getByRole('button',{name:'Сохранить на карте',exact:true}).click();
 expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({source_url:'https://wayyaam.ru/nearby/index.html?lat=43.3300000&lng=45.7000000'}),undefined);
});
test('a failed save stays on the form with its values',async()=>{
 const screen=await mount();await screen.getByRole('button',{name:'Выбрать тестовую точку',exact:true}).click();
 mocks.save.mockRejectedValueOnce(new Error('Не удалось сохранить точку.'));
 await screen.getByLabelText('Короткое описание').fill('QA описание');
 await screen.getByRole('button',{name:'Сохранить на карте',exact:true}).click();
 await expect.element(screen.getByRole('alert')).toHaveTextContent('Не удалось сохранить точку.');
 await expect.element(screen.getByLabelText('Короткое описание')).toHaveValue('QA описание');
});
