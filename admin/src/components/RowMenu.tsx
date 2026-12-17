import { MoreHorizontal } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useDropdown } from '../lib/useDropdown';

/** The less-used row actions behind "⋯", so each row shows one main action. */
export function RowMenu({ label, items }: { label: string; items: { label: string; onSelect: () => void; disabled?: boolean; danger?: boolean }[] }) {
  const { t } = useI18n();
  const menu = useDropdown();
  return (
    <div className="dropdown row-menu" ref={menu.ref}>
      <button
        type="button"
        className="icon-button"
        aria-haspopup="menu"
        aria-expanded={menu.open}
        aria-label={t('moreActionsFor', { name: label })}
        onClick={() => menu.setOpen(!menu.open)}
      >
        <MoreHorizontal aria-hidden size={18} />
      </button>
      {menu.open && (
        <div className="dropdown-panel" role="menu">
          {items.map((i) => (
            <button
              key={i.label}
              type="button"
              role="menuitem"
              className={`dropdown-item${i.danger ? ' dropdown-item--danger' : ''}`}
              disabled={i.disabled}
              onClick={() => {
                menu.setOpen(false);
                i.onSelect();
              }}
            >
              {i.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
