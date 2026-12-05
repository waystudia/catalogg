import { useEffect, useRef, useState } from 'react';
import { reviewPartnerDemo } from '../../shared/api/partnerDemoApi';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useBackAction, useHistoryViewState, useEntrySnapshotState } from '../../shared/ExactBackNavigation';
import { applicationBusinessName, getPartnerApplications, partnerApplicationsKey, partnerApplicationsPageSize, type PartnerApplication } from '../../shared/api/partnerApplicationsApi';

const kinds = { restaurant: 'Ресторан', shop: 'Магазин', courier: 'Курьер' };
const transport = (application: PartnerApplication) => application.application_kind === 'courier' ? [application.details.vehicleType, application.details.vehicleBrand, application.details.vehicleModel, application.details.carNumber, application.details.carRegion].filter(Boolean).join(' ') || '—' : '—';
const statuses = { pending: 'Новая', reviewing: 'В работе', approved: 'Одобрена', rejected: 'Отклонена' };

export function PartnerApplicationsPage({ onCreate }: { onCreate: (application: PartnerApplication) => void }) {
  const [selectedId, setSelectedId, replaceSelectedId] = useHistoryViewState('platform.partnerApplications.profile', '', { preserveScroll: true });
  const closeProfile = useBackAction(() => replaceSelectedId(''));
  const profileDialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [rejectId, setRejectId] = useState('');
  const review = async (id: string, decision: 'approved' | 'rejected') => {
    setBusy(id); setError('');
    try { await reviewPartnerDemo(id, decision); setRejectId(''); await query.refetch(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Не удалось обработать заявку.'); }
    finally { setBusy(''); }
  };
  const [page, setPage] = useEntrySnapshotState('platform.partnerApplications.page', 1);
  const query = useQuery({
    queryKey: [...partnerApplicationsKey, page],
    queryFn: () => getPartnerApplications(page),
    refetchInterval: 30_000,
    refetchOnMount: 'always'
  });
  const items = query.data?.items ?? [];
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / partnerApplicationsPageSize));

  const selected = items.find((item) => item.id === selectedId);
  useEffect(() => {
    const dialog = profileDialog.current;
    if (selected?.id && dialog && !dialog.open) dialog.showModal();
    if (!selected?.id && dialog?.open) dialog.close();
  }, [selected?.id]);

  return (
    <main className="platform-page partner-inbox">
      <header className="platform-page-head">
        <div><h1>Заявки партнёров</h1><p>Здесь появляются заявки из раздела «Для бизнеса и курьеров».</p></div>
      </header>
      {error && <p role="alert">{error}</p>}
      {query.isPending && <div className="platform-state" role="status">Загружаем заявки…</div>}
      {query.isError && (
        <div className="platform-state" role="alert">
          Не удалось загрузить заявки. <button type="button" onClick={() => void query.refetch()}>Повторить</button>
        </div>
      )}
      {query.isSuccess && items.length === 0 && <div className="platform-state">На этой странице пока нет заявок.</div>}
      <section className="partner-inbox__list" aria-label="Список заявок" tabIndex={0}>
        <table className="partner-inbox__table" aria-label="Входящие заявки">
          <thead><tr>{['Заявитель / бизнес', 'Тип', 'Статус', 'Контакт', 'Почта', 'Телефон', 'Город', 'Территории', 'Транспорт'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>
        {items.map((application) => {
          const name = applicationBusinessName(application);
          const city = application.details?.city;

          return (
            <tr key={application.id} onClick={() => { setRejectId(''); setSelectedId(application.id); }}>
              <th scope="row"><button className="partner-inbox__open" title={name} aria-label={`Открыть профиль: ${name}`}>{name}</button></th>
              <td title={kinds[application.application_kind]}>{kinds[application.application_kind]}</td>
              <td><span className="partner-inbox__status">{statuses[application.status]}</span></td>
              <td title={application.applicant_name}>{application.applicant_name}</td>
              <td title={application.applicant_email}>{application.applicant_email}</td>
              <td title={application.applicant_phone}>{application.applicant_phone}</td>
              <td title={String(city || '—')}>{String(city || '—')}</td>
              <td title={Array.isArray(application.details.workAreas) ? application.details.workAreas.join(', ') : String(city || '—')}>{Array.isArray(application.details.workAreas) ? application.details.workAreas.join(', ') || '—' : String(city || '—')}</td>
              <td title={transport(application)}>{transport(application)}</td>
            </tr>
          );
        })}
          </tbody>
        </table>
      </section>
      <dialog ref={profileDialog} className="partner-profile" aria-label="Профиль заявителя" onCancel={(event) => { event.preventDefault(); closeProfile(); }}>
        {selected && <>
          <header><button type="button" onClick={closeProfile}>Назад к списку</button><span className="partner-inbox__status">{statuses[selected.status]}</span></header>
          <h2>{applicationBusinessName(selected)}</h2>
          <p>{kinds[selected.application_kind]} · Заявка № {selected.id.slice(0, 8).toUpperCase()}</p>
          <dl>
            <div><dt>Контакт</dt><dd>{selected.applicant_name}</dd></div>
            <div><dt>Почта</dt><dd>{selected.applicant_email}</dd></div>
            <div><dt>Телефон</dt><dd>{selected.applicant_phone}</dd></div>
            {typeof selected.details.businessPhone === 'string' && <div><dt>Телефон бизнеса</dt><dd>{selected.details.businessPhone}</dd></div>}
            <div><dt>Город</dt><dd>{String(selected.details.city || '—')}</dd></div>
            <div><dt>Территории</dt><dd>{Array.isArray(selected.details.workAreas) ? selected.details.workAreas.join(', ') : String(selected.details.city || '—')}</dd></div>
            {selected.application_kind === 'courier' && <div><dt>Транспорт</dt><dd>{transport(selected)}</dd></div>}
            <div><dt>Доступ</dt><dd>{selected.demo_user_id ? selected.status === 'approved' ? 'Рабочий кабинет' : selected.status === 'rejected' ? 'Доступ закрыт' : 'Демо-кабинет' : 'Без аккаунта'}</dd></div>
          </dl>
          {error && <p role="alert">{error}</p>}
          <section className="partner-inbox__actions" aria-label="Действия по заявке">
              {selected.demo_user_id && <div>
                {selected.status !== 'approved' && selected.status !== 'rejected' && <button disabled={Boolean(busy)} onClick={() => void review(selected.id, 'approved')}>Одобрить и открыть рабочий кабинет</button>}
                {selected.status === 'rejected' && <button disabled={Boolean(busy)} onClick={() => void review(selected.id, 'rejected')}>Завершить удаление аккаунта</button>}
                {selected.status !== 'rejected' && (rejectId === selected.id ? <div role="group" aria-label="Подтверждение отклонения"><p>Доступ будет закрыт, учётная запись удалена. Подтвердите отклонение.</p><button disabled={Boolean(busy)} onClick={() => void review(selected.id, 'rejected')}>Подтвердить отклонение и удалить аккаунт</button><button onClick={() => setRejectId('')}>Отмена</button></div> : <button disabled={Boolean(busy)} onClick={() => setRejectId(selected.id)}>Отклонить и удалить аккаунт</button>)}
              </div>}
              {!selected.demo_user_id && (selected.status === 'pending' || selected.status === 'reviewing') && selected.application_kind === 'restaurant' && (
                <button type="button" aria-label={`Создать клиента по заявке: ${applicationBusinessName(selected)}`} onClick={() => { closeProfile(); onCreate(selected); }}>
                  Создать клиента по заявке
                </button>
              )}
              {!selected.demo_user_id && (selected.status === 'pending' || selected.status === 'reviewing') && selected.application_kind === 'courier' && <Link to="/admin/drivers">Перейти к водителям</Link>}
              {!selected.demo_user_id && (selected.status === 'pending' || selected.status === 'reviewing') && selected.application_kind === 'shop' && <small>Свяжитесь с заявителем: подключение магазина пока оформляется отдельно.</small>}
          </section>
        </>}
      </dialog>
      {(page > 1 || pages > 1) && (
        <nav className="platform-pagination" aria-label="Страницы заявок">
          <span>Страница {page} из {Math.max(page, pages)}</span>
          <div>
            <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} aria-label="Предыдущая страница">‹</button>
            <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pages} aria-label="Следующая страница">›</button>
          </div>
        </nav>
      )}
    </main>
  );
}
