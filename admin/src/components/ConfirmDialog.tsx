import { useState, type ReactNode } from 'react';
import { useI18n } from '../lib/i18n';
import { Button } from './Button';
import { Dialog } from './Dialog';

type Ask = {
  title: string;
  body: ReactNode;
  /** The confirm button's label: the verb, e.g. "Deactivate". */
  action: string;
  destructive?: boolean;
  /** Handles its own errors (pages already show them as toasts); the dialog closes when it settles. */
  run: () => Promise<unknown> | void;
};

/** One confirmation step before a hard-to-undo action. Render `view` once per page. */
export function useConfirm() {
  const { t } = useI18n();
  const [ask, setAsk] = useState<Ask>();
  const [busy, setBusy] = useState(false);

  async function go(a: Ask) {
    setBusy(true);
    try {
      await a.run();
    } finally {
      setBusy(false);
      setAsk(undefined);
    }
  }

  const view = (
    <Dialog open={!!ask} title={ask?.title ?? ''} onClose={() => !busy && setAsk(undefined)}>
      {ask && (
        <div className="dialog-form">
          <p>{ask.body}</p>
          <div className="form-actions">
            <Button variant="secondary" disabled={busy} onClick={() => setAsk(undefined)}>
              {t('cancel')}
            </Button>
            <Button variant={ask.destructive ? 'destructive' : 'primary'} disabled={busy} onClick={() => void go(ask)}>
              {ask.action}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
  return { confirm: setAsk as (a: Ask) => void, view };
}
