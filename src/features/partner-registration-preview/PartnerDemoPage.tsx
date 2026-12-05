import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { getMyPartnerDemo, openApprovedPartnerWorkspace, signOutPartnerDemo } from '../../shared/api/partnerDemoApi';
import './partner-demo.css';
const demoQueryClient = new QueryClient();
export function PartnerDemoPage() {
 return <QueryClientProvider client={demoQueryClient}><PartnerDemoWorkspace /></QueryClientProvider>;
}
function PartnerDemoWorkspace() {
 const query = useQuery({ queryKey: ['my-partner-demo'], staleTime: 0, gcTime: 0, refetchOnMount: 'always', queryFn: getMyPartnerDemo, refetchInterval: 15000, retry: false });
 const [tab, setTab] = useState('Обзор');
 const [delivery, setDelivery] = useState(0);
 const [product, setProduct] = useState('');
 const [products, setProducts] = useState(['Учебный товар — 100 ₽']);
 const [error, setError] = useState('');
 const demo = query.data;
 useEffect(() => {
  if (demo?.status === 'approved' && demo.redirect) void openApprovedPartnerWorkspace(demo.redirect).catch((e: Error) => setError(e.message));
 }, [demo?.status, demo?.redirect]);
 if (query.isPending) return <main className="partner-demo"><p role="status">Открываем ваш кабинет…</p></main>;
 if (query.isError) return <main className="partner-demo"><p role="alert">Не удалось проверить доступ.</p><button onClick={() => void query.refetch()}>Повторить</button></main>;
 if (!demo) return <main className="partner-demo"><h1>Доступ к кабинету закрыт</h1><p>Войдите в аккаунт. Если заявка отклонена, обратитесь в поддержку WayYaam.</p><Link to="/login">Войти</Link><Link to="/profile/support">Поддержка</Link></main>;
 const driver = demo.kind === 'courier';
 return <main className="partner-demo">
  <header><Link to="/profile">WayYaam</Link><button onClick={() => void signOutPartnerDemo().then(() => { window.location.hash = '/profile'; window.location.reload(); })}>Выйти</button></header>
  <p className="partner-demo__eyebrow">Ваш аккаунт · {demo.name}</p>
  <h1>{driver ? 'Кабинет водителя' : 'Кабинет бизнеса'}</h1>
  <aside role="status"><strong>Демо · Ожидается одобрение WayYaam</strong><p>{driver ? 'Можно изучить кабинет и попробовать учебную доставку. Реальные заказы пока недоступны.' : 'Можно изучить кабинет и попробовать добавить товары. Ваш каталог не опубликован, реальные заказы пока недоступны.'}</p><small>Учебные изменения сохраняются только до закрытия страницы.</small></aside>
  <nav aria-label="Разделы кабинета">{['Обзор', driver ? 'Доставки' : 'Товары', 'Статистика', 'Профиль'].map((name) => <button key={name} aria-pressed={tab === name} onClick={() => setTab(name)}>{name}</button>)}</nav>
  {error && <p role="alert">{error}</p>}
  {(tab === 'Обзор' || tab === 'Доставки') && <section><h2>{driver ? 'Попробуйте доставку' : String(demo.details.businessName ?? 'Ваш бизнес')}</h2><p>Заявка № {demo.id.slice(0,8).toUpperCase()} · На проверке</p>
   {driver ? <><h3>Учебная доставка · 150 ₽</h3><p>Точка выдачи → адрес получателя · 2 км</p><p>{['Новый учебный заказ', 'Учебный заказ принят', 'Учебная доставка завершена'][delivery]}</p>{delivery < 2 ? <button onClick={() => setDelivery(delivery + 1)}>{delivery === 0 ? 'Принять учебный заказ' : 'Завершить учебную доставку'}</button> : <button onClick={() => setDelivery(0)}>Попробовать ещё раз</button>}</> : <><p>Начните с каталога: добавьте учебный товар и посмотрите, как устроен кабинет.</p><button onClick={() => setTab('Товары')}>Открыть товары</button></>}
  </section>}
  {tab === 'Товары' && <section><h2>Учебный каталог</h2><ul>{products.map((name, index) => <li key={index}>{name}</li>)}</ul><form onSubmit={(event) => { event.preventDefault(); if (product.trim()) { setProducts([...products, product.trim()]); setProduct(''); } }}><label>Название товара<input value={product} onChange={(event) => setProduct(event.target.value)} required maxLength={120} /></label><button>Добавить в демо</button></form></section>}
  {tab === 'Статистика' && <section><h2>Учебная статистика</h2><p>Реальных заказов: 0</p><p>Реальный доход: 0 ₽</p>{driver && <p>Учебных доставок: {delivery === 2 ? 1 : 0}</p>}</section>}
  {tab === 'Профиль' && <section><h2>Ваш профиль</h2><p>{demo.name}</p><p>{String(demo.details.city ?? '')}</p><p>Роль: {driver ? 'Водитель' : demo.kind === 'shop' ? 'Владелец магазина' : 'Владелец ресторана'}</p><p>После одобрения ваш аккаунт сохранится, и откроется рабочий кабинет.</p><Link to="/profile/support">Связаться с поддержкой</Link></section>}
 </main>;
}
