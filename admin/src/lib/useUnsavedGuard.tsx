import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { useI18n } from './i18n';

/** While `dirty`, leaving the page asks first: in-app links via the router, reload/close via the browser.
 *  Render the returned element once per page. */
export function useUnsavedGuard(dirty: boolean) {
  const { t } = useI18n();
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <Dialog open={blocker.state === 'blocked'} title={t('unsavedTitle')} onClose={() => blocker.reset?.()}>
      <div className="dialog-form">
        <p>{t('unsavedBody')}</p>
        <div className="form-actions">
          <Button variant="secondary" onClick={() => blocker.reset?.()}>
            {t('keepEditing')}
          </Button>
          <Button variant="destructive" onClick={() => blocker.proceed?.()}>
            {t('discardChanges')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
