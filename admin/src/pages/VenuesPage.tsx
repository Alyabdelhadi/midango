import { dateLocale } from '../lib/locale';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { Field } from '../components/Field';
import { ListToolbar, matches, useInitialQuery } from '../components/ListToolbar';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import { RowMenu } from '../components/RowMenu';
import { useSort } from '../components/SortTh';
import { Pill } from '../components/Pill';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import type { OperatorAction, Photo, VenueSummary } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import { useToast } from '../lib/useToast';
import type { MessageKey } from '../locales/en';
import { StaffForm } from './StaffForm';
import { MediaSection, type MediaChange } from './venue/MediaSection';

type VenueFilter = 'all' | 'live' | 'draft' | 'suspended';

/** Where a venue operates; the server sets its currency, time zone and VAT from this (AdminEndpoints.Markets). */
const MARKETS: [string, MessageKey][] = [
  ['LB', 'marketLB'],
  ['SA', 'marketSA'],
  ['AE', 'marketAE'],
];
const VENUE_FILTERS: [VenueFilter, MessageKey][] = [
  ['all', 'filterAll'],
  ['live', 'filterLive'],
  ['draft', 'filterDraft'],
  ['suspended', 'filterSuspended'],
];

export function VenuesPage() {
  const { t, name } = useI18n();
  const venues = useLoad(() => api<VenueSummary[]>('/admin/venues'));
  const [creating, setCreating] = useState(false);
  const [managerFor, setManagerFor] = useState<VenueSummary | null>(null);
  const [suspending, setSuspending] = useState<VenueSummary | null>(null);
  const [mediaFor, setMediaFor] = useState<VenueSummary | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { openVenue } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const list = venues.data;
  const [q, setQ] = useState(useInitialQuery());
  const [status, setStatus] = useState<VenueFilter>('all');
  const filtered = list?.filter(
    (v) =>
      matches(`${v.nameEn} ${v.nameAr}`, q) &&
      (status === 'all' ||
        (status === 'suspended' ? v.suspended : !v.suspended && v.published === (status === 'live'))),
  );
  const { sorted: shown, th } = useSort(
    filtered,
    { nameEn: (v) => v.nameEn, nameAr: (v) => v.nameAr, status: (v) => (v.suspended ? 2 : v.published ? 0 : 1) },
    ['nameEn', 'asc'],
  );

  async function enterVenue(venue: VenueSummary) {
    setBusyId(venue.id);
    try {
      await openVenue(venue.id);
      navigate('/today');
    } catch (err) {
      toast.show('error', errorText(err));
      setBusyId(null);
    }
  }

  async function setSuspended(venue: VenueSummary, suspend: boolean) {
    setBusyId(venue.id);
    try {
      const updated = await api<VenueSummary>(`/admin/venues/${venue.id}/${suspend ? 'suspend' : 'unsuspend'}`, {
        method: 'POST',
        body: {},
      });
      venues.setData((all) => all?.map((v) => (v.id === updated.id ? updated : v)));
      toast.show('success', t(suspend ? 'venueSuspended' : 'venueUnsuspended', { venue: name(venue) }));
    } catch (err) {
      toast.show('error', errorText(err));
    } finally {
      setBusyId(null);
      setSuspending(null);
    }
  }

  return (
    <div className="page">
      <PageHeader title={t('navVenues')} action={<Button onClick={() => setCreating(true)}>{t('newVenue')}</Button>} />
      {venues.error && <Notice tone="error">{venues.error}</Notice>}
      {!list && !venues.error && <p className="page-loading">{t('loading')}</p>}
      {list?.length === 0 && <p className="empty">{t('noVenues')}</p>}
      {list && list.length > 0 && (
        <ListToolbar
          q={q}
          onQ={setQ}
          placeholder={t('searchVenues')}
          filters={VENUE_FILTERS}
          filter={status}
          onFilter={setStatus}
          shown={shown!.length}
          total={list.length}
        />
      )}
      {shown?.length === 0 && list!.length > 0 && <p className="empty">{t('noMatches')}</p>}
      {shown && shown.length > 0 && (
        <table className="mg-table">
          <thead>
            <tr>
              {th('nameEn', t('nameEn'))}
              {th('nameAr', t('nameAr'))}
              {th('status', t('status'))}
              <th scope="col">
                <span className="visually-hidden">{t('actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((venue) => (
              <tr key={venue.id}>
                <td>{venue.nameEn}</td>
                <td dir="rtl" lang="ar">
                  {venue.nameAr}
                </td>
                <td>
                  <VenueStatus venue={venue} />
                  <OperatorLog venueId={venue.id} />
                </td>
                <td className="row-actions">
                  <Button
                    variant="secondary"
                    disabled={busyId === venue.id}
                    disabledReason={venue.suspended ? t('openSuspendedReason') : undefined}
                    onClick={() => void enterVenue(venue)}
                  >
                    {t('openVenue')}
                  </Button>
                  <RowMenu
                    label={name(venue)}
                    items={[
                      { label: t('photos'), onSelect: () => setMediaFor(venue) },
                      { label: t('addManager'), onSelect: () => setManagerFor(venue) },
                      venue.suspended
                        ? { label: t('unsuspend'), disabled: busyId === venue.id, onSelect: () => void setSuspended(venue, false) }
                        : { label: t('suspend'), danger: true, disabled: busyId === venue.id, onSelect: () => setSuspending(venue) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <Dialog open={creating} title={t('newVenue')} onClose={() => setCreating(false)}>
        <NewVenueForm
          onCancel={() => setCreating(false)}
          onSaved={() => {
            setCreating(false);
            venues.reload();
            toast.show('success', t('venueCreated'));
          }}
        />
      </Dialog>

      <Dialog
        open={mediaFor !== null}
        title={t('photosFor', { venue: mediaFor ? name(mediaFor) : '' })}
        onClose={() => setMediaFor(null)}
      >
        {mediaFor && <VenueMedia venueId={mediaFor.id} />}
      </Dialog>

      <Dialog
        open={managerFor !== null}
        title={t('addManagerTo', { venue: managerFor ? name(managerFor) : '' })}
        onClose={() => setManagerFor(null)}
      >
        {managerFor && (
          <StaffForm
            path={`/admin/venues/${managerFor.id}/staff`}
            role="VenueManager"
            onCancel={() => setManagerFor(null)}
            onSaved={() => {
              setManagerFor(null);
              toast.show('success', t('managerAdded'));
            }}
          />
        )}
      </Dialog>

      <Dialog
        open={suspending !== null}
        title={t('suspendTitle', { venue: suspending ? name(suspending) : '' })}
        onClose={() => setSuspending(null)}
      >
        {suspending && (
          <div className="dialog-form">
            <p>{t('suspendConfirm')}</p>
            <div className="form-actions">
              <Button variant="secondary" onClick={() => setSuspending(null)}>
                {t('cancel')}
              </Button>
              <Button
                variant="destructive"
                disabled={busyId === suspending.id}
                onClick={() => void setSuspended(suspending, true)}
              >
                {t('suspend')}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
      {toast.view}
    </div>
  );
}

function VenueStatus({ venue }: { venue: VenueSummary }) {
  const { t } = useI18n();
  if (venue.suspended) return <Pill tone="warning">{t('venueSuspendedStatus')}</Pill>;
  return venue.published ? <Pill tone="success">{t('venuePublishedStatus')}</Pill> : <Pill>{t('venueDraftStatus')}</Pill>;
}

/** The latest changes operators made inside this venue, fetched the first time it is opened. */
function OperatorLog({ venueId }: { venueId: string }) {
  const { t, lang } = useI18n();
  const [actions, setActions] = useState<OperatorAction[]>();
  const [error, setError] = useState<string>();

  function load() {
    if (actions) return;
    api<OperatorAction[]>(`/admin/venues/${venueId}/actions`).then(setActions, (err: unknown) => setError(errorText(err)));
  }

  // `at` is UTC; Intl shows it in the viewer's local time.
  const when = new Intl.DateTimeFormat(dateLocale(lang), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <details className="operator-log" onToggle={(e) => e.currentTarget.open && load()}>
      <summary>{t('operatorChanges')}</summary>
      {error ? (
        <Notice tone="error">{error}</Notice>
      ) : !actions ? (
        <p className="muted">{t('loading')}</p>
      ) : actions.length === 0 ? (
        <p className="muted">{t('noOperatorChanges')}</p>
      ) : (
        <ul>
          {actions.map((a, i) => (
            <li key={i}>
              {when.format(new Date(a.at))} · {a.operatorName} ·{' '}
              <bdi dir="ltr">
                {a.method} {a.path} → {a.status}
              </bdi>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function NewVenueForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const { t } = useI18n();
  const [nameEn, setNameEn] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [market, setMarket] = useState('LB');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await api('/admin/venues', { method: 'POST', body: { nameEn, nameAr, market } });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="dialog-form" onSubmit={submit}>
      {error && <Notice tone="error">{error}</Notice>}
      <Field label={t('nameEn')}>
        <input required maxLength={120} value={nameEn} onChange={(e) => setNameEn(e.target.value)} />
      </Field>
      <Field label={t('nameAr')}>
        <input required maxLength={120} dir="rtl" lang="ar" value={nameAr} onChange={(e) => setNameAr(e.target.value)} />
      </Field>
      <Field label={t('market')} hint={t('marketHint')}>
        <select value={market} onChange={(e) => setMarket(e.target.value)}>
          {MARKETS.map(([code, key]) => (
            <option key={code} value={code}>
              {t(key)}
            </option>
          ))}
        </select>
      </Field>
      <div className="form-actions">
        <Button variant="secondary" onClick={onCancel}>
          {t('cancel')}
        </Button>
        <Button type="submit" disabled={busy}>
          {t('save')}
        </Button>
      </div>
    </form>
  );
}

/** The team edits any venue's logo and photos here, without opening the venue as its manager. */
function VenueMedia({ venueId }: { venueId: string }) {
  const { t } = useI18n();
  const base = `/admin/venues/${venueId}`;
  const media = useLoad(() => api<{ logoUrl: string | null; photos: Photo[] }>(`${base}/media`));
  const [error, setError] = useState<string | null>(null);

  const change: MediaChange = async (action) => {
    setError(null);
    try {
      const patch = await action();
      media.setData((m) => m && { ...m, ...patch });
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    }
  };

  if (media.error) return <Notice tone="error">{media.error}</Notice>;
  if (!media.data) return <p className="page-loading">{t('loading')}</p>;
  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      <MediaSection venue={media.data} canEdit change={change} base={base} />
    </>
  );
}
