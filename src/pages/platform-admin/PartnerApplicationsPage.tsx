import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useEntrySnapshotState } from '../../shared/ExactBackNavigation';
import { applicationBusinessName, getPartnerApplications, partnerApplicationsKey, partnerApplicationsPageSize, type PartnerApplication } from '../../shared/api/partnerApplicationsApi';

const kinds = { restaurant: 'Ресторан', shop: 'Магазин', courier: 'Курьер' };
const statuses = { pending: 'Новая', reviewing: 'В работе', approved: 'Обработана', rejected: 'Отклонена' };

export function PartnerApplicationsPage({ onCreate }: { onCreate: (application: PartnerApplication) => void }) {
  const [page, setPage] = useEntrySnapshotState('platform.partnerApplications.page', 1);
  const query = useQuery({
    queryKey: [...partnerApplicationsKey, page],
    queryFn: () => getPartnerApplications(page),
    refetchInterval: 30_000,
    refetchOnMount: 'always'
  });
  const items = query.data?.items ?? [];
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / partnerApplicationsPageSize));

  return (
    <main className="platform-page partner-inbox">
      <header className="platform-page-head">
        <div><h1>Заявки партнёров</h1><p>Здесь появляются заявки из раздела «Для бизнеса и курьеров».</p></div>
      </header>
      {query.isPending && <div className="platform-state" role="status">Загружаем заявки…</div>}
      {query.isError && (
        <div className="platform-state" role="alert">
          Не удалось загрузить заявки. <button type="button" onClick={() => void query.refetch()}>Повторить</button>
        </div>
      )}
      {query.isSuccess && items.length === 0 && <div className="platform-state">На этой странице пока нет заявок.</div>}
      <section className="partner-inbox__list" aria-label="Входящие заявки">
        {items.map((application) => {
          const name = applicationBusinessName(application);
          const city = application.details?.city;
          const open = application.status === 'pending' || application.status === 'reviewing';

          return (
            <article className="partner-inbox__card" key={application.id}>
              <header>
                <div><h2>{name}</h2><span>{kinds[application.application_kind]}{typeof city === 'string' && city ? ` · ${city}` : ''}</span></div>
                <strong className="partner-inbox__status">{statuses[application.status]}</strong>
              </header>
              <dl>
                <div><dt>Контакт</dt><dd>{application.applicant_name}</dd></div>
                <div><dt>Почта</dt><dd>{application.applicant_email}</dd></div>
                <div><dt>Телефон</dt><dd>{application.applicant_phone}</dd></div>
              </dl>
              {open && application.application_kind === 'restaurant' && (
                <button type="button" aria-label={`Создать клиента по заявке: ${name}`} onClick={() => onCreate(application)}>
                  Создать клиента по заявке
                </button>
              )}
              {open && application.application_kind === 'courier' && <Link to="/admin/drivers">Перейти к водителям</Link>}
              {open && application.application_kind === 'shop' && <small>Свяжитесь с заявителем: подключение магазина пока оформляется отдельно.</small>}
            </article>
          );
        })}
      </section>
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
