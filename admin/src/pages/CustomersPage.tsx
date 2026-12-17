import { useState } from 'react';
import { Field } from '../components/Field';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { clock, dayOf, formatDay } from '../lib/time';
import type { VenueCustomer } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { useInitialQuery } from '../components/ListToolbar';
import { useSort } from '../components/SortTh';
import { useDebounced } from '../lib/useDebounced';

/** The API returns at most this many (VenueInsightEndpoints, Take(200)), most recent first. */
const CUSTOMERS_CAP = 200;

export function CustomersPage() {
  const { t } = useI18n();
  const [term, setTerm] = useState(useInitialQuery());
  const q = useDebounced(term.trim());

  return (
    <div className="page">
      <PageHeader title={t('navCustomers')} />
      <p className="page-intro">{t('customersIntro')}</p>
      <form className="search-form" onSubmit={(e) => e.preventDefault()} role="search">
        <Field label={t('search')} hint={t('searchCustomersHint')}>
          <input type="search" value={term} onChange={(e) => setTerm(e.target.value)} />
        </Field>
      </form>
      <CustomersTable key={q} q={q} />
    </div>
  );
}

function CustomersTable({ q }: { q: string }) {
  const { t, lang } = useI18n();
  const list = useLoad(() => api<VenueCustomer[]>(`/venue/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`));
  const { sorted, th } = useSort(
    list.data,
    {
      customer: (c) => c.name,
      bookings: (c) => c.bookings,
      cancellations: (c) => c.cancellations,
      noShows: (c) => c.noShows,
      last: (c) => c.lastBookingAt,
    },
    ['last', 'desc'],
  );

  if (list.error) return <Notice tone="error">{list.error}</Notice>;
  if (!sorted) return <p className="page-loading">{t('loading')}</p>;
  if (sorted.length === 0) return <p className="empty">{t('noCustomers')}</p>;

  return (
    <>
    {sorted.length >= CUSTOMERS_CAP && <Notice tone="info">{t('listCappedNoDates', { n: CUSTOMERS_CAP })}</Notice>}
    <table className="mg-table">
      <thead>
        <tr>
          {th('customer', t('customer'))}
          <th scope="col">{t('phone')}</th>
          {th('bookings', t('navBookings'), true)}
          {th('cancellations', t('cancellations'), true)}
          {th('noShows', t('tileNoShows'), true)}
          {th('last', t('lastBooking'), true)}
        </tr>
      </thead>
      <tbody>
        {sorted.map((c) => (
          <tr key={c.id}>
            <td>{c.name ?? <span className="muted">{t('noName')}</span>}</td>
            <td>
              <bdi dir="ltr">{c.phoneMasked}</bdi>
            </td>
            <td className="numeric">{c.bookings}</td>
            <td className="numeric">{c.cancellations}</td>
            <td className="numeric">{c.noShows}</td>
            <td>
              {formatDay(dayOf(c.lastBookingAt), lang, 'short')} · {clock(c.lastBookingAt)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    </>
  );
}
