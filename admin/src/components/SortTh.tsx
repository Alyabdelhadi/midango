import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

type Key = string | number | null | undefined;
type Dir = 'asc' | 'desc';

/** Client-side sorting for a list already loaded in the page. Empty values always go last. */
export function useSort<T, K extends string>(
  rows: T[] | undefined,
  by: Record<K, (row: T) => Key>,
  initial: [NoInfer<K>, Dir],
) {
  const [[key, dir], setSort] = useState<[K, Dir]>(initial);
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const sorted = rows && [...rows].sort((a, b) => {
    const x = by[key](a);
    const y = by[key](b);
    if (x == null || x === '') return y == null || y === '' ? 0 : 1;
    if (y == null || y === '') return -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
    return dir === 'asc' ? c : -c;
  });
  /** Click a header: sort by it (text A→Z, numbers and dates newest/biggest first); click again to flip. */
  const th = (k: K, label: ReactNode, numeric = false) => (
    <SortTh
      key={k}
      label={label}
      numeric={numeric}
      dir={k === key ? dir : null}
      onClick={() => setSort(k === key ? [k, dir === 'asc' ? 'desc' : 'asc'] : [k, numeric ? 'desc' : 'asc'])}
    />
  );
  return { sorted, th };
}

function SortTh(props: { label: ReactNode; numeric: boolean; dir: Dir | null; onClick: () => void }) {
  const Icon = props.dir === 'asc' ? ArrowUp : props.dir === 'desc' ? ArrowDown : ArrowUpDown;
  return (
    <th
      scope="col"
      className={props.numeric ? 'numeric' : undefined}
      aria-sort={props.dir === 'asc' ? 'ascending' : props.dir === 'desc' ? 'descending' : undefined}
    >
      <button type="button" className={`sort-button${props.dir ? ' sort-button--on' : ''}`} onClick={props.onClick}>
        {props.label}
        <Icon aria-hidden size={14} />
      </button>
    </th>
  );
}
