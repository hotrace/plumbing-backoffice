import { useEffect, useRef, useState } from 'react';
import { api, QUOTES_CHANGED } from './api';

const POLL_MS = 30_000;
const TITLE = document.title;

interface Summary {
  newCount: number;
  pendingPayments: number;
  latestId: number;
  latestCustomer: string | null;
}

export interface QuoteAlert {
  id: number;
  customer: string | null;
  /** How many requests arrived since the last check. */
  count: number;
}

/** Two short tones. Browsers stay silent until the page has been clicked once. */
function chime() {
  try {
    const ctx = new AudioContext();
    [880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + i * 0.18;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {
    // No sound is fine; the badge and banner still show.
  }
}

/**
 * Watches for customer quote requests while the backoffice is open.
 * Returns how many are waiting (status "new") and an alert for ones that
 * arrived after the page was opened.
 */
export function useQuoteAlerts() {
  const [newCount, setNewCount] = useState(0);
  // Slips waiting for staff to check.
  const [pendingPayments, setPendingPayments] = useState(0);
  const [alert, setAlert] = useState<QuoteAlert | null>(null);
  const lastSeen = useRef<number | null>(null);

  useEffect(() => {
    let stopped = false;
    const check = async () => {
      try {
        const s = await api<Summary>('/admin/quote-requests/summary');
        if (stopped) return;
        setNewCount(s.newCount);
        setPendingPayments(s.pendingPayments);
        if (lastSeen.current !== null && s.latestId > lastSeen.current) {
          const arrived = s.latestId - lastSeen.current;
          setAlert((a) => ({
            id: s.latestId,
            customer: s.latestCustomer,
            count: (a?.count ?? 0) + arrived,
          }));
          chime();
          // Let an open quotes page pick up the new rows.
          window.dispatchEvent(new CustomEvent(QUOTES_CHANGED, { detail: 'poll' }));
        }
        lastSeen.current = s.latestId;
      } catch {
        // Offline or logged out: try again on the next tick.
      }
    };
    // Staff changing a status should update the badge right away.
    const onChanged = (e: Event) => {
      if ((e as CustomEvent).detail !== 'poll') check();
    };
    check();
    const timer = setInterval(check, POLL_MS);
    window.addEventListener(QUOTES_CHANGED, onChanged);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener(QUOTES_CHANGED, onChanged);
      document.title = TITLE;
    };
  }, []);

  // Visible in the browser tab even when another tab is in front.
  useEffect(() => {
    document.title = newCount > 0 ? `(${newCount}) ${TITLE}` : TITLE;
  }, [newCount]);

  return { newCount, pendingPayments, alert, dismiss: () => setAlert(null) };
}
