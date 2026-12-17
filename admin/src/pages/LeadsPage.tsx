import { useSort } from '../components/SortTh';
import { dateLocale } from '../lib/locale';
import { useState } from 'react';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import { api, errorText } from '../lib/api';
import { useI18n } from '../lib/i18n';
import type { VenueLead } from '../lib/types';
import { useLoad } from '../lib/useLoad';
import type { MessageKey } from '../locales/en';
import { ListToolbar, matches, useInitialQuery } from '../components/ListToolbar';
import { useToast } from '../lib/useToast';

type LeadFilter = 'all' | 'waiting' | 'contacted';
const LEAD_FILTERS: [LeadFilter, MessageKey][] = [
  ['all', 'filterAll'],
  ['waiting', 'filterWaiting'],
  ['contacted', 'filterContacted'],
];

export function LeadsPage() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const leads = useLoad(() => api<VenueLead[]>('/admin/leads'));
  const [busyId, setBusyId] = useState<string | null>(null);
  const [q, setQ] = useState(useInitialQuery());
  const [state, setState] = useState<LeadFilter>('all');
  const filtered = leads.data?.filter(
    (l) =>
      matches(`${l.venueName} ${l.contactName} ${l.city} ${l.phone}`, q) &&
      (state === 'all' || (l.contactedAt === null) === (state === 'waiting')),
  );
  const { sorted: shown, th } = useSort(
    filtered,
    {
      received: (l) => l.createdAt,
      venue: (l) => l.venueName,
      contact: (l) => l.contactName,
      courts: (l) => l.courts,
      status: (l) => (l.contactedAt ? 1 : 0),
    },
    ['received', 'desc'],
  );

  async function toggle(lead: VenueLead) {
    setBusyId(lead.id);
    try {
      const updated = await api<VenueLead>(`/admin/leads/${lead.id}/contacted`, {
        method: 'PUT',
        body: { contacted: !lead.contactedAt },
      });
      leads.setData((list) => list?.map((l) => (l.id === updated.id ? updated : l)));
      toast.show('success', t(updated.contactedAt ? 'leadMarkedContacted' : 'leadMarkedWaiting', { venue: updated.venueName }));
    } catch (err) {
      toast.show('error', errorText(err));
    } finally {
      setBusyId(null);
    }
  }

  // createdAt is UTC; Intl shows it in the viewer's local time.
  const received = new Intl.DateTimeFormat(dateLocale(lang), {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <div className="page">
      <PageHeader title={t('navLeads')} />
      <p className="page-intro">{t('leadsIntro')}</p>
      {leads.data && leads.data.length > 0 && (
        <ListToolbar
          q={q}
          onQ={setQ}
          placeholder={t('searchLeads')}
          filters={LEAD_FILTERS}
          filter={state}
          onFilter={setState}
          shown={shown!.length}
          total={leads.data.length}
        />
      )}
      {/* The API returns the latest 200 (LeadEndpoints, Take(200)). */}
      {leads.data && leads.data.length >= 200 && <Notice tone="info">{t('listCappedNoDates', { n: 200 })}</Notice>}
      {leads.error ? (
        <Notice tone="error">{leads.error}</Notice>
      ) : !leads.data ? (
        <p className="page-loading">{t('loading')}</p>
      ) : leads.data.length === 0 ? (
        <p className="empty">{t('noLeads')}</p>
      ) : shown!.length === 0 ? (
        <p className="empty">{t('noMatches')}</p>
      ) : (
        <table className="mg-table">
          <thead>
            <tr>
              {th('received', t('leadReceived'), true)}
              {th('venue', t('leadVenue'))}
              {th('contact', t('leadContact'))}
              {th('courts', t('leadCourts'), true)}
              <th scope="col">{t('leadMessage')}</th>
              {th('status', t('status'))}
            </tr>
          </thead>
          <tbody>
            {shown!.map((l) => (
              <tr key={l.id}>
                <td>{received.format(new Date(l.createdAt))}</td>
                <td>
                  {l.venueName}
                  <div className="muted">{l.city}</div>
                </td>
                <td>
                  {l.contactName}
                  <div>
                    <a href={`tel:${l.phone}`}>
                      <bdi dir="ltr" className="nowrap">{l.phone}</bdi>
                    </a>
                  </div>
                </td>
                <td className="numeric">{l.courts}</td>
                <td className="lead-message">{l.message || '—'}</td>
                <td>
                  <Button variant="secondary" disabled={busyId === l.id} onClick={() => toggle(l)}>
                    {l.contactedAt ? t('contacted') : t('markContacted')}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {toast.view}
    </div>
  );
}
