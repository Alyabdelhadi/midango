import { useState } from 'react';
import { useConfirm } from '../../components/ConfirmDialog';
import { useUnsavedGuard } from '../../lib/useUnsavedGuard';
import { Notice } from '../../components/Notice';
import { PageHeader } from '../../components/PageHeader';
import { api, ApiError, errorText } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { MISSING_KEY, type Category, type CourtInput, type Hours, type MissingItem, type Venue } from '../../lib/types';
import { useLoad } from '../../lib/useLoad';
import { useToast } from '../../lib/useToast';
import type { MessageKey } from '../../locales/en';
import { CourtsSection } from './CourtsSection';
import { DetailsSection, type DetailsInput } from './DetailsSection';
import { HoursSection } from './HoursSection';
import { MediaSection, type MediaChange } from './MediaSection';
import { PublishPanel } from './PublishPanel';

export function VenuePage({ canEdit }: { canEdit: boolean }) {
  const { t, name, list } = useI18n();
  const venue = useLoad(() => api<Venue>('/venue'));
  const categories = useLoad(() => api<Category[]>('/categories'));
  const toast = useToast();
  const ask = useConfirm();
  // One router blocker per page, so both forms report here.
  const [detailsDirty, setDetailsDirty] = useState(false);
  const [hoursDirty, setHoursDirty] = useState(false);
  const unsaved = useUnsavedGuard(detailsDirty || hoursDirty);

  async function run(action: () => Promise<Venue>, success: MessageKey) {
    try {
      venue.setData(await action());
      toast.show('success', t(success));
    } catch (err) {
      const missing =
        err instanceof ApiError && err.missing
          ? ` ${list(err.missing.map((m) => t(MISSING_KEY[m as MissingItem])))}`
          : '';
      toast.show('error', errorText(err) + missing);
    }
  }

  const changeMedia: MediaChange = async (action) => {
    try {
      const patch = await action();
      venue.setData((v) => v && { ...v, ...patch });
      toast.show('success', t('saved'));
      return true;
    } catch (err) {
      toast.show('error', errorText(err));
      return false;
    }
  };

  async function saveCourt(courtId: string | null, input: CourtInput) {
    const updated = await api<Venue>(courtId ? `/venue/courts/${courtId}` : '/venue/courts', {
      method: courtId ? 'PUT' : 'POST',
      body: input,
    });
    venue.setData(updated);
    toast.show('success', t('saved'));
  }

  const loadError = venue.error ?? categories.error;
  if (loadError) {
    return (
      <div className="page">
        <Notice tone="error">{loadError}</Notice>
      </div>
    );
  }
  if (!venue.data || !categories.data) return <p className="page-loading">{t('loading')}</p>;
  const current = venue.data;

  return (
    <div className="page">
      <PageHeader title={name(current)} />
      {!canEdit && <Notice tone="info">{t('readOnlyVenue')}</Notice>}
      <PublishPanel
        venue={current}
        canEdit={canEdit}
        onPublish={() => void run(() => api<Venue>('/venue/publish', { method: 'POST' }), 'publishedNotice')}
        onUnpublish={() =>
          ask.confirm({
            title: t('unpublishTitle'),
            body: t('unpublishConfirm', { venue: name(current) }),
            action: t('unpublish'),
            destructive: true,
            run: () => run(() => api<Venue>('/venue/unpublish', { method: 'POST' }), 'unpublishedNotice'),
          })
        }
      />
      <DetailsSection
        venue={current}
        canEdit={canEdit}
        onSave={(input: DetailsInput) => run(() => api<Venue>('/venue', { method: 'PUT', body: input }), 'saved')}
        onDirty={setDetailsDirty}
      />
      <MediaSection venue={current} canEdit={canEdit} change={changeMedia} />
      <HoursSection
        venue={current}
        canEdit={canEdit}
        onSave={(hours: Hours[]) => run(() => api<Venue>('/venue/hours', { method: 'PUT', body: hours }), 'saved')}
        onDirty={setHoursDirty}
      />
      <CourtsSection venue={current} categories={categories.data} canEdit={canEdit} onSave={saveCourt} />
      {ask.view}
      {unsaved}
      {toast.view}
    </div>
  );
}
