import { useEffect, useState } from 'react';
import { Pager, usePaged } from '../paging';
import { Link } from 'react-router-dom';
import { api, baht, PAYMENT_LABEL, Quote, QuoteStatus, QUOTES_CHANGED, thaiDateTime } from '../api';

const LABEL: Record<QuoteStatus, string> = {
  NEW: 'ใหม่',
  IN_PROGRESS: 'กำลังดำเนินการ',
  QUOTED: 'ส่งใบเสนอราคาแล้ว',
  ORDERED: 'ลูกค้ายืนยันสั่งซื้อ',
  SHIPPED: 'จัดส่งแล้ว',
  CLOSED: 'ปิดงาน',
  CANCELLED: 'ยกเลิก',
};
const ORDER = Object.keys(LABEL) as QuoteStatus[];

/** The usual next step from each status, shown as the main button. */
const NEXT: Partial<Record<QuoteStatus, { to: QuoteStatus; label: string }>> = {
  NEW: { to: 'IN_PROGRESS', label: 'รับเรื่อง' },
  IN_PROGRESS: { to: 'QUOTED', label: 'ส่งใบเสนอราคาแล้ว' },
  QUOTED: { to: 'ORDERED', label: 'ลูกค้ายืนยันสั่งซื้อ' },
  ORDERED: { to: 'SHIPPED', label: 'จัดส่งแล้ว' },
  SHIPPED: { to: 'CLOSED', label: 'ปิดงาน' },
  CLOSED: { to: 'IN_PROGRESS', label: 'เปิดงานใหม่' },
  CANCELLED: { to: 'IN_PROGRESS', label: 'เปิดงานใหม่' },
};
const CAN_CANCEL: QuoteStatus[] = ['NEW', 'IN_PROGRESS', 'QUOTED', 'ORDERED'];
const OPEN: QuoteStatus[] = ['NEW', 'IN_PROGRESS', 'QUOTED', 'ORDERED', 'SHIPPED'];

type Filter = 'OPEN' | 'ALL' | QuoteStatus;

const QUOTES_PER_PAGE = 5;

export default function Quotes() {
  const [items, setItems] = useState<Quote[] | null>(null);
  const [filter, setFilter] = useState<Filter>('OPEN');
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () =>
    api<Quote[]>('/admin/quote-requests')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
    // The menu announces new requests; show them here without a manual reload.
    window.addEventListener(QUOTES_CHANGED, load);
    return () => window.removeEventListener(QUOTES_CHANGED, load);
  }, []);

  const update = async (id: number, body: { status?: QuoteStatus; staffNote?: string }) => {
    setError('');
    setBusy(true);
    try {
      await api(`/admin/quote-requests/${id}`, 'PATCH', body);
      if (body.staffNote !== undefined) {
        setNotes(({ [id]: _saved, ...rest }) => rest);
      }
      window.dispatchEvent(new Event(QUOTES_CHANGED));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = (quote: Quote) => {
    if (window.confirm(`ยกเลิกใบขอราคา #${quote.id} ของ ${quote.customerName} ใช่ไหม?`)) {
      update(quote.id, { status: 'CANCELLED' });
    }
  };

  const count = (f: Filter) =>
    (items ?? []).filter((q) =>
      f === 'ALL' ? true : f === 'OPEN' ? OPEN.includes(q.status) : q.status === f,
    ).length;
  const shown = (items ?? []).filter((q) =>
    filter === 'ALL' ? true : filter === 'OPEN' ? OPEN.includes(q.status) : q.status === filter,
  );
  // Each request is a tall card, so a fixed handful per page keeps the page short.
  const paged = usePaged(shown, QUOTES_PER_PAGE);
  const filters: Array<[Filter, string]> = [
    ['OPEN', 'ยังไม่ปิด'],
    ...ORDER.map((s): [Filter, string] => [s, LABEL[s]]),
    ['ALL', 'ทั้งหมด'],
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ใบขอราคาจากลูกค้า</h1>
          <div className="muted">รายการที่ลูกค้าส่งมาจากหน้าร้าน</div>
        </div>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {items && (
        <div className="chips" role="group" aria-label="กรองตามสถานะ">
          {filters.map(([f, label]) => (
            <button
              key={f}
              type="button"
              className={`chip${filter === f ? ' active' : ''}`}
              aria-pressed={filter === f}
              onClick={() => {
                setFilter(f);
                paged.setPage(1);
              }}
            >
              {label} ({count(f)})
            </button>
          ))}
        </div>
      )}
      {items && shown.length === 0 && (
        <div className="card pad empty">
          {items.length === 0 ? 'ยังไม่มีใบขอราคา' : 'ไม่มีใบขอราคาในสถานะนี้'}
        </div>
      )}
      {paged.rows.map((quote) => {
        const next = NEXT[quote.status];
        const note = notes[quote.id] ?? quote.staffNote ?? '';
        const noteDirty = note.trim() !== (quote.staffNote ?? '');
        // Material plus labour per unit; null when the item has neither.
        const prices = quote.items.map((i) =>
          i.variant.sellPrice == null && i.variant.laborPrice == null
            ? null
            : ((i.variant.sellPrice ?? 0) + (i.variant.laborPrice ?? 0)) * i.quantity,
        );
        const anyLabor = quote.items.some((i) => i.variant.laborPrice != null);
        const total = prices.reduce<number>((sum, p) => sum + (p ?? 0), 0);
        const partial = prices.some((p) => p == null);
        return (
          <section className="card pad quote" key={quote.id}>
            <div className="section-head">
              <div>
                <h2>
                  #{quote.id} · {quote.customerName}{' '}
                  <span className={`badge quote-${quote.status.toLowerCase()}`}>{LABEL[quote.status]}</span>
                </h2>
                <div className="muted small">
                  ส่งเมื่อ {thaiDateTime(quote.createdAt)} · โทร{' '}
                  <a className="link" href={`tel:${quote.phone}`}>
                    {quote.phone}
                  </a>
                  {quote.email ? ` · ${quote.email}` : ''}
                  {quote.customer ? ` · สมาชิก #${quote.customer.id} ${quote.customer.name}` : ''}
                  {quote.status !== 'NEW' ? ` · อัปเดตล่าสุด ${thaiDateTime(quote.updatedAt)}` : ''}
                </div>
              </div>
              <div className="actions">
                {next && (
                  <button
                    type="button"
                    className={`btn${OPEN.includes(quote.status) ? ' primary' : ''}`}
                    disabled={busy}
                    onClick={() => update(quote.id, { status: next.to })}
                  >
                    {next.label}
                  </button>
                )}
                {CAN_CANCEL.includes(quote.status) && (
                  <button type="button" className="btn danger" disabled={busy} onClick={() => cancel(quote)}>
                    ยกเลิก
                  </button>
                )}
                <label>
                  <span className="sr-only">แก้สถานะของใบขอราคา #{quote.id} เอง</span>
                  <select
                    value={quote.status}
                    disabled={busy}
                    onChange={(e) => update(quote.id, { status: e.target.value as QuoteStatus })}
                  >
                    {ORDER.map((s) => (
                      <option key={s} value={s}>
                        {LABEL[s]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            {quote.note && (
              <p>
                <span className="strong">ข้อความจากลูกค้า:</span> {quote.note}
              </p>
            )}
            <p>
              <span className="strong">การชำระเงิน:</span>{' '}
              {quote.payAmount != null
                ? `ยอดที่ต้องโอน ${baht(quote.payAmount)} บาท (รวม VAT)`
                : 'ยังไม่กำหนดยอด (มีสินค้าที่ต้องเสนอราคา)'}
              {quote.payments.length === 0 && ' · ยังไม่แจ้งโอน'}
              {quote.payments.map((p) => (
                <span key={p.id}>
                  {' · '}
                  <Link className="link" to="/payments">
                    แจ้งโอน {baht(p.amount)} บาท
                  </Link>{' '}
                  <span className={`badge pay-${p.status.toLowerCase()}`}>{PAYMENT_LABEL[p.status]}</span>
                </span>
              ))}
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>สินค้า</th>
                    <th>ขนาด</th>
                    <th>SKU</th>
                    <th className="num">จำนวน</th>
                    <th className="num">ราคาขาย/หน่วย (บาท)</th>
                    {anyLabor && <th className="num">ค่าแรง/หน่วย (บาท)</th>}
                    <th className="num">รวม (บาท)</th>
                  </tr>
                </thead>
                <tbody>
                  {quote.items.map((item, i) => (
                    <tr key={item.id}>
                      <td>{item.variant.product.nameTh}</td>
                      <td>{item.variant.sizeLabel}</td>
                      <td className="muted small">{item.variant.sku}</td>
                      <td className="num">
                        {item.quantity} {item.variant.unit ?? item.variant.product.unit}
                      </td>
                      <td className="num">{baht(item.variant.sellPrice)}</td>
                      {anyLabor && <td className="num">{baht(item.variant.laborPrice)}</td>}
                      <td className="num">{baht(prices[i])}</td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={anyLabor ? 6 : 5} className="num strong">
                      รวมตามราคาปัจจุบัน{anyLabor ? ' (วัสดุและค่าแรง)' : ''} ไม่รวม VAT{partial ? ' (ไม่นับรายการที่ยังไม่มีราคา)' : ''}
                    </td>
                    <td className="num strong">{baht(total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="note-row">
              <label>
                บันทึกของร้าน (เช่น ขนส่งและเลขพัสดุ ลูกค้าไม่เห็น)
                <input
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNotes({ ...notes, [quote.id]: e.target.value })}
                />
              </label>
              <button
                type="button"
                className="btn"
                disabled={busy || !noteDirty}
                onClick={() => update(quote.id, { staffNote: note })}
              >
                บันทึกโน้ต
              </button>
            </div>
          </section>
        );
      })}
      <Pager
        page={paged.page}
        pages={paged.pages}
        total={paged.total}
        size={QUOTES_PER_PAGE}
        onPage={(p) => {
          paged.setPage(p);
          window.scrollTo({ top: 0 });
        }}
      />
    </>
  );
}
