import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { useI18n } from '../../lib/i18n';
import type { Venue } from '../../lib/types';

export type DetailsInput = {
  nameEn: string;
  nameAr: string;
  addressEn: string;
  addressAr: string;
  latitude: number | null;
  longitude: number | null;
  timeZoneId: string;
  freeCancellationHours: number;
};

export function DetailsSection({
  venue,
  canEdit,
  onSave,
  onDirty,
}: {
  venue: Venue;
  canEdit: boolean;
  onSave: (input: DetailsInput) => Promise<void>;
  onDirty: (dirty: boolean) => void;
}) {
  const { t } = useI18n();
  const saved = draftOf(venue);
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof draft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const toNumber = (value: string) => (value.trim() === '' ? null : Number(value));
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  // After our own save, take the server's copy (it may normalise, e.g. 24.70 → 24.7). Other changes
  // to the venue (a photo upload) must not wipe edits in progress, hence the flag.
  const justSaved = useRef(false);
  useEffect(() => {
    if (!justSaved.current) return;
    justSaved.current = false;
    setDraft(draftOf(venue));
  }, [venue]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    justSaved.current = true;
    await onSave({
      nameEn: draft.nameEn,
      nameAr: draft.nameAr,
      addressEn: draft.addressEn,
      addressAr: draft.addressAr,
      latitude: toNumber(draft.latitude),
      longitude: toNumber(draft.longitude),
      timeZoneId: venue.timeZoneId,
      freeCancellationHours: Number(draft.freeCancellationHours),
    });
    setBusy(false);
  }

  return (
    <section className="card">
      <h2>{t('venueDetails')}</h2>
      <form className="dialog-form" onSubmit={submit}>
        <fieldset className="form-grid" disabled={!canEdit}>
          <Field label={t('nameEn')}>
            <input required maxLength={120} value={draft.nameEn} onChange={(e) => set('nameEn')(e.target.value)} />
          </Field>
          <Field label={t('nameAr')}>
            <input required maxLength={120} dir="rtl" lang="ar" value={draft.nameAr} onChange={(e) => set('nameAr')(e.target.value)} />
          </Field>
          <Field label={t('addressEn')}>
            <input maxLength={200} value={draft.addressEn} onChange={(e) => set('addressEn')(e.target.value)} />
          </Field>
          <Field label={t('addressAr')}>
            <input maxLength={200} dir="rtl" lang="ar" value={draft.addressAr} onChange={(e) => set('addressAr')(e.target.value)} />
          </Field>
          <Field label={t('latitude')} hint={t('locationHint')}>
            <input
              type="number"
              step="any"
              min={-90}
              max={90}
              inputMode="decimal"
              value={draft.latitude}
              onChange={(e) => set('latitude')(e.target.value)}
            />
          </Field>
          <Field label={t('longitude')}>
            <input
              type="number"
              step="any"
              min={-180}
              max={180}
              inputMode="decimal"
              value={draft.longitude}
              onChange={(e) => set('longitude')(e.target.value)}
            />
          </Field>
          <Field label={t('freeCancellationHours')} hint={t('freeCancellationHint')}>
            <input
              type="number"
              min={0}
              max={168}
              step={1}
              required
              inputMode="numeric"
              value={draft.freeCancellationHours}
              onChange={(e) => set('freeCancellationHours')(e.target.value)}
            />
          </Field>
        </fieldset>
        {canEdit && (
          <div className="form-actions">
            <Button type="submit" disabled={busy || !dirty}>
              {busy ? t('saving') : t('save')}
            </Button>
          </div>
        )}
      </form>
    </section>
  );
}

function draftOf(venue: Venue) {
  return {
    nameEn: venue.nameEn,
    nameAr: venue.nameAr,
    addressEn: venue.addressEn ?? '',
    addressAr: venue.addressAr ?? '',
    latitude: venue.latitude?.toString() ?? '',
    longitude: venue.longitude?.toString() ?? '',
    freeCancellationHours: String(venue.freeCancellationHours),
  };
}
