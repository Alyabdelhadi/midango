import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import { Pill } from '../components/Pill';
import { navMatch } from '../layout/nav';
import { api, errorText } from '../lib/api';
import { describe } from '../lib/auditActions';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { dateLocale } from '../lib/locale';
import { localToday } from '../lib/greeting';
import type { OperatorAction, Statement, VenueDetail } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { useToast } from '../lib/useToast';
import { StaffForm } from './StaffForm';
import { VenueMedia, VenueStatus } from './VenuesPage';

/** One venue for the Midango team: what it is, who runs it, what it owes this month, and what was changed. */
export function VenueDetailPage() {
  const { id = '' } = useParams();
  const { t, name, lang, money } = useI18n();
  const { staff, openVenue } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const venue = useLoad(() => api<VenueDetail>(`/admin/venues/${id}`));
  const [addingManager, setAddingManager] = useState(false);
  const [opening, setOpening] = useState(false);

  if (venue.error) return <div className="page"><Notice tone="error">{venue.error}</Notice></div>;
  if (!venue.data) return <p className="page-loading">{t('loading')}</p>;
  const v = venue.data;
  const canSeeMoney = !!staff && navMatch(staff, '/accounting') !== null;

  async function enter() {
    setOpening(true);
    try {
      await openVenue(v.id);
      navigate('/today');
    } catch (err) {
      toast.show('error', errorText(err));
      setOpening(false);
    }
  }

  return (
    <div className="page">
      <PageHeader
        title={name(v)}
        action={
          <Button disabled={opening} disabledReason={v.suspended ? t('openSuspendedReason') : undefined} onClick={() => void enter()}>
            {t('openVenue')}
          </Button>
        }
      />
      <div className="detail-meta">
        <VenueStatus venue={v} />
        <span lang={lang === 'ar' ? 'en' : 'ar'} dir={lang === 'ar' ? 'ltr' : 'rtl'} className="muted">
          {lang === 'ar' ? v.nameEn : v.nameAr}
        </span>
      </div>

      <div className="detail-grid">
        <section className="card">
          <h2 className="card-title">{t('venueAbout')}</h2>
          <dl className="facts">
            <dt>{t('venueAddress')}</dt>
            <dd>{(lang === 'ar' ? v.addressAr : v.addressEn) ?? v.addressEn ?? <span className="muted">{t('noAddressYet')}</span>}</dd>
            <dt>{t('venueMoney')}</dt>
            <dd>
              <bdi dir="ltr">{v.currencyCode}</bdi> · {t('vatN', { n: v.vatPercent })}
            </dd>
            <dt>{t('venueTimeZone')}</dt>
            <dd><bdi dir="ltr">{v.timeZoneId}</bdi></dd>
            <dt>{t('venueAdded')}</dt>
            <dd>{new Intl.DateTimeFormat(dateLocale(lang), { dateStyle: 'medium' }).format(new Date(v.createdAt))}</dd>
          </dl>
        </section>

        {canSeeMoney && <MonthStatement venueId={v.id} />}
      </div>

      <section className="card card--flush">
        <h2 className="card-title">{t('courtsN', { n: v.courts.length })}</h2>
        {v.courts.length === 0 ? (
          <p className="empty card-pad">{t('noCourtsYet')}</p>
        ) : (
          <table className="mg-table">
            <thead>
              <tr>
                <th scope="col">{t('court')}</th>
                <th scope="col">{t('sport')}</th>
                <th scope="col">{t('courtType')}</th>
                <th scope="col" className="numeric">{t('price')}</th>
              </tr>
            </thead>
            <tbody>
              {v.courts.map((c, i) => (
                <tr key={i}>
                  <td>
                    {name(c)} {!c.active && <Pill>{t('hidden')}</Pill>}
                  </td>
                  <td>{name({ nameEn: c.sportEn, nameAr: c.sportAr })}</td>
                  <td>{t(c.indoor ? 'indoor' : 'outdoor')}</td>
                  <td className="numeric">{t('perHour', { price: money(c.hourlyPrice, v.currencyCode) })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="card card--flush">
        <div className="card-head">
          <h2 className="card-title">{t('team')}</h2>
          <Button variant="secondary" onClick={() => setAddingManager(true)}>
            {t('addManager')}
          </Button>
        </div>
        {v.staff.length === 0 ? (
          <p className="empty card-pad">{t('noVenueTeam')}</p>
        ) : (
          <table className="mg-table">
            <thead>
              <tr>
                <th scope="col">{t('displayName')}</th>
                <th scope="col">{t('email')}</th>
                <th scope="col">{t('role')}</th>
                <th scope="col">{t('status')}</th>
              </tr>
            </thead>
            <tbody>
              {v.staff.map((s) => (
                <tr key={s.id}>
                  <td>{s.displayName}</td>
                  <td><bdi dir="ltr">{s.email}</bdi></td>
                  <td>{t(s.role === 'VenueManager' ? 'roleVenueManager' : 'roleDeskStaff')}</td>
                  <td>{s.active ? <Pill tone="success">{t('active')}</Pill> : <Pill>{t('inactive')}</Pill>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <VenueMedia venueId={v.id} />

      <ChangeHistory venueId={v.id} />

      <Dialog open={addingManager} title={t('addManagerTo', { venue: name(v) })} onClose={() => setAddingManager(false)}>
        {addingManager && (
          <StaffForm
            path={`/admin/venues/${v.id}/staff`}
            role="VenueManager"
            onCancel={() => setAddingManager(false)}
            onSaved={() => {
              setAddingManager(false);
              toast.show('success', t('managerAdded'));
              venue.reload();
            }}
          />
        )}
      </Dialog>
      {toast.view}
    </div>
  );
}

/** This month so far, from the same statement Accounting shows (never recalculated here). */
function MonthStatement({ venueId }: { venueId: string }) {
  const { t, money } = useI18n();
  const month = localToday().slice(0, 7);
  const res = useLoad(() => api<Statement>(`/admin/accounting?month=${month}`));
  const r = res.data?.rows.find((x) => x.venueId === venueId);
  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">{t('thisMonthStatement')}</h2>
        <Link to={`/accounting?month=${month}`}>{t('openInAccounting')}</Link>
      </div>
      {res.error ? (
        <Notice tone="error">{res.error}</Notice>
      ) : !res.data ? (
        <p className="muted">{t('loading')}</p>
      ) : !r ? (
        <p className="muted">{t('noStatementYet')}</p>
      ) : (
        <dl className="facts">
          <dt>{t('tileCashCollected')}</dt>
          <dd className="numeric">{money(r.cash, r.currency)}</dd>
          <dt>{t('fee')}</dt>
          <dd className="numeric">{money(r.fee, r.currency)}</dd>
          <dt>{t('tilePointsOwed')}</dt>
          <dd className="numeric">{money(r.pointsOwed, r.currency)}</dd>
          <dt>{t('net')}</dt>
          <dd className="numeric">
            <strong>{money(r.net, r.currency)}</strong>{' '}
            {r.paidAt ? <Pill tone="success">{t('paidAmount', { amount: money(r.paidAmount ?? 0, r.currency) })}</Pill>
              : r.net === 0 ? <Pill>{t('nothingDue')}</Pill> : <Pill tone="warning">{t('unpaid')}</Pill>}
          </dd>
        </dl>
      )}
    </section>
  );
}

/** What the Midango team changed in this venue, in plain words; the raw request stays under "Technical details". */
function ChangeHistory({ venueId }: { venueId: string }) {
  const { t, lang } = useI18n();
  const list = useLoad(() => api<OperatorAction[]>(`/admin/venues/${venueId}/actions`));
  // `at` is UTC; Intl shows it in the viewer's local time.
  const when = new Intl.DateTimeFormat(dateLocale(lang), { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <section className="card">
      <h2 className="card-title">{t('changeHistory')}</h2>
      {list.error ? (
        <Notice tone="error">{list.error}</Notice>
      ) : !list.data ? (
        <p className="muted">{t('loading')}</p>
      ) : list.data.length === 0 ? (
        <p className="muted">{t('noOperatorChanges')}</p>
      ) : (
        <ol className="history">
          {list.data.map((a, i) => {
            const what = describe(a.method, a.path);
            return (
              <li key={i}>
                <span className="history-what">
                  {what ? t(what) : t('auditOtherChange')} {a.status >= 400 && <Pill tone="warning">{t('auditFailed')}</Pill>}
                </span>
                <span className="muted">
                  {a.operatorName} · {when.format(new Date(a.at))}
                </span>
                <details className="history-tech">
                  <summary>{t('technicalDetails')}</summary>
                  <code dir="ltr">
                    {a.method} {a.path} → {a.status}
                  </code>
                </details>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
