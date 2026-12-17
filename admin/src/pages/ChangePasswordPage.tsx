import { useState, type FormEvent } from 'react';
import { Button } from '../components/Button';
import { Field } from '../components/Field';
import { LanguageToggle } from '../components/LanguageToggle';
import { Notice } from '../components/Notice';
import { PageHeader } from '../components/PageHeader';
import { errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';

const MIN_LENGTH = 10;

/** Full screen when a temporary password must be replaced; `inShell` is the voluntary change from the user menu. */
export function ChangePasswordPage({ inShell = false }: { inShell?: boolean }) {
  const { changePassword, signOut } = useAuth();
  const { t } = useI18n();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (next.length < MIN_LENGTH) return setError(t('passwordTooShort'));
    if (next !== confirm) return setError(t('passwordsDontMatch'));
    setBusy(true);
    setError(undefined);
    setDone(false);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const fields = (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      {done && inShell && <Notice tone="success">{t('passwordChanged')}</Notice>}
      <Field label={t(inShell ? 'yourCurrentPassword' : 'currentPassword')}>
        <input type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </Field>
      <Field label={t('newPassword')} hint={t('passwordTooShort')}>
        <input type="password" required minLength={MIN_LENGTH} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      </Field>
      <Field label={t('confirmPassword')}>
        <input type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
    </>
  );

  if (inShell) {
    return (
      <div className="page">
        <PageHeader title={t('changePassword')} />
        <form className="card dialog-form" onSubmit={submit}>
          {fields}
          <div className="form-actions">
            <Button type="submit" disabled={busy}>
              {busy ? t('saving') : t('savePassword')}
            </Button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <img src="/midango-icon.png" alt="Midango" height={40} />
        <h1>{t('changePasswordTitle')}</h1>
        <p>{t('changePasswordIntro')}</p>
        {fields}
        <Button type="submit" disabled={busy}>
          {t('savePassword')}
        </Button>
        <Button variant="text" onClick={() => void signOut()}>
          {t('signOut')}
        </Button>
        <LanguageToggle />
      </form>
    </div>
  );
}
