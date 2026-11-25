import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const MIN_ROWS = 5;
// Space kept under the table for the pager and the page's bottom padding.
const RESERVE = 96;

/**
 * How many table rows fit between the table's top and the bottom of the window,
 * so a list fills the screen next to the menu instead of scrolling the page.
 * Put `ref` on the element that wraps the table. Until rows are on screen (`loaded`)
 * the guess `rowHeight` is used; after that, the tallest row actually drawn.
 */
export function useFitRows(rowHeight: number, loaded: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  // Measured once, so the page size does not jump while paging.
  const measured = useRef<number | null>(null);
  const [size, setSize] = useState(10);

  useLayoutEffect(() => {
    const measure = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      const head = el.querySelector('thead')?.getBoundingClientRect().height ?? 0;
      if (measured.current === null) {
        const heights = [...el.querySelectorAll(':scope > table > tbody > tr')]
          .filter((tr) => !tr.classList.contains('detail-row') && !tr.querySelector('td.empty'))
          .map((tr) => tr.getBoundingClientRect().height);
        if (heights.length) measured.current = Math.max(...heights);
      }
      const room = window.innerHeight - top - head - RESERVE;
      setSize(Math.max(MIN_ROWS, Math.floor(room / (measured.current ?? rowHeight))));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [rowHeight, loaded]);

  return { ref, size };
}

/** Cuts a list that is already in memory into pages. */
export function usePaged<T>(items: T[] | null | undefined, size: number) {
  const [wanted, setPage] = useState(1);
  const total = items?.length ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(wanted, pages);
  // Stay on a real page when rows are removed or the window grows.
  useEffect(() => {
    if (wanted !== page) setPage(page);
  }, [wanted, page]);
  const rows = items?.slice((page - 1) * size, page * size) ?? [];
  return { rows, page, pages, total, setPage, first: (page - 1) * size };
}

interface PagerProps {
  page: number;
  pages: number;
  total: number;
  size: number;
  onPage: (page: number) => void;
}

/** Page numbers with a few neighbours of the current page; hidden when everything fits. */
export function Pager({ page, pages, total, size, onPage }: PagerProps) {
  if (pages <= 1) return null;
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter((p) => p >= 1 && p <= pages);
  const from = (page - 1) * size + 1;
  const to = Math.min(total, page * size);
  return (
    <nav className="pager" aria-label="เลือกหน้า">
      <span className="muted">
        {from}–{to} จาก {total} รายการ
      </span>
      <span className="pages">
        <button type="button" className="btn small" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          ก่อนหน้า
        </button>
        {shown.map((p, i) => (
          <span key={p} className="pages">
            {i > 0 && p - shown[i - 1] > 1 && <span className="muted">…</span>}
            <button
              type="button"
              className={`btn small${p === page ? ' current' : ''}`}
              aria-current={p === page ? 'page' : undefined}
              aria-label={`หน้า ${p}`}
              onClick={() => onPage(p)}
            >
              {p}
            </button>
          </span>
        ))}
        <button type="button" className="btn small" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          ถัดไป
        </button>
      </span>
    </nav>
  );
}
