import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  api,
  apiFile,
  baht,
  Payment,
  PAYMENT_LABEL,
  PaymentStatus,
  QUOTES_CHANGED,
  thaiDateTime,
} from '../api';
import { Pager, useFitRows, usePaged } from '../paging';

type Filter = 'ALL' | PaymentStatus;
const FILTERS: Array<[Filter, string]> = [
  ['PENDING', PAYMENT_LABEL.PENDING],
  ['APPROVED', PAYMENT_LABEL.APPROVED],
  ['REJECTED', PAYMENT_LABEL.REJECTED],
  ['ALL', 'ทั้งหมด'],
];

/** True when the customer transferred a different amount from what the order came to. */
const mismatch = (p: Payment) => p.quote.payAmount != null && Math.abs(p.quote.payAmount - p.amount) >= 0.01;

/** Transfers customers reported from the storefront. Staff compare each slip with the bank statement. */
export default function Payments() {
  const [items, setItems] = useState<Payment[] | null>(null);
  const [filter, setFilter] = useState<Filter>('PENDING');
  const [openId, setOpenId] = useState<number | null>(null);
  const [slip, setSlip] = useState<{ url?: string; error?: string }>({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = () =>
    api<Payment[]>('/admin/payments')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
    // The menu polls for new slips; show them here without a manual reload.
    window.addEventListener(QUOTES_CHANGED, load);
    return () => window.removeEventListener(QUOTES_CHANGED, load);
  }, []);

  // The slip is private, so it is fetched with the staff sign-in rather than linked by address.
  useEffect(() => {
    setSlip({});
    setReason('');
    if (openId === null) return;
    let url: string | undefined;
    let closed = false;
    apiFile(`/admin/payments/${openId}/slip`)
      .then((u) => {
        url = u;
        if (closed) URL.revokeObjectURL(u);
        else setSlip({ url: u });
      })
      .catch((e) => !closed && setSlip({ error: e.message }));
    return () => {
      closed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [openId]);

  const shown = (items ?? []).filter((p) => filter === 'ALL' || p.status === filter);
  const count = (f: Filter) => (items ?? []).filter((p) => f === 'ALL' || p.status === f).length;
  const fit = useFitRows(64, shown.length > 0);
  const paged = usePaged(shown, fit.size);
  const open = items?.find((p) => p.id === openId) ?? null;

  const review = async (payment: Payment, status: 'APPROVED' | 'REJECTED') => {
    if (status === 'REJECTED' && !reason.trim()) {
      setError('กรุณาระบุเหตุผลที่ไม่อนุมัติ ลูกค้าจะเห็นข้อความนี้');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api(`/admin/payments/${payment.id}/review`, 'PATCH', {
        status,
        rejectReason: status === 'REJECTED' ? reason.trim() : undefined,
      });
      setOpenId(null);
      setNotice(
        status === 'APPROVED'
          ? `อนุมัติการโอนของใบขอราคา #${payment.quoteId} แล้ว`
          : `ไม่อนุมัติการโอนของใบขอราคา #${payment.quoteId} และแจ้งเหตุผลให้ลูกค้าแล้ว`,
      );
      // Updates this list, the menu badge and the quotes page.
      window.dispatchEvent(new Event(QUOTES_CHANGED));
    } catch (err) {
      setError((err as Error).message);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ประวัติการโอนเงิน</h1>
          <div className="muted">
            สลิปที่ลูกค้าแจ้งโอนจากหน้าร้าน ตรวจยอดกับรายการเดินบัญชีของร้านก่อนอนุมัติ
          </div>
        </div>
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert ok" role="status">
          {notice}
        </div>
      )}

      {open && (
        <section className="card pad" aria-label={`ตรวจสลิปของใบขอราคา #${open.quoteId}`}>
          <div className="section-head">
            <h2>
              ตรวจสลิป · ใบขอราคา #{open.quoteId} · {open.quote.customerName}{' '}
              <span className={`badge pay-${open.status.toLowerCase()}`}>{PAYMENT_LABEL[open.status]}</span>
            </h2>
            <button type="button" className="btn" onClick={() => setOpenId(null)}>
              ปิด
            </button>
          </div>
          <div className="slip-review">
            <div className="slip-image">
              {slip.url ? (
                <a href={slip.url} target="_blank" rel="noreferrer" title="เปิดรูปขนาดเต็มในแท็บใหม่">
                  <img src={slip.url} alt={`สลิปโอนเงินของใบขอราคา #${open.quoteId}`} />
                </a>
              ) : (
                <div className={slip.error ? 'alert' : 'muted'}>{slip.error ?? 'กำลังโหลดสลิป…'}</div>
              )}
            </div>
            <div className="slip-facts">
              <dl>
                <dt>ยอดที่ลูกค้าแจ้งโอน</dt>
                <dd className="strong">{baht(open.amount)} บาท</dd>
                <dt>ยอดที่ต้องชำระ (รวม VAT)</dt>
                <dd>
                  {open.quote.payAmount != null ? `${baht(open.quote.payAmount)} บาท` : 'ไม่ได้กำหนด (มีสินค้าที่ต้องเสนอราคา)'}
                </dd>
                <dt>โอนเมื่อ</dt>
                <dd>{thaiDateTime(open.paidAt)}</dd>
                <dt>เข้าบัญชี</dt>
                <dd>{open.bankLabel}</dd>
                <dt>ลูกค้า</dt>
                <dd>
                  {open.quote.customerName} · โทร{' '}
                  <a className="link" href={`tel:${open.quote.phone}`}>
                    {open.quote.phone}
                  </a>
                </dd>
                <dt>แจ้งเมื่อ</dt>
                <dd>{thaiDateTime(open.createdAt)}</dd>
                {open.reviewedAt && (
                  <>
                    <dt>ตรวจโดย</dt>
                    <dd>
                      {open.reviewedBy?.name ?? '–'} · {thaiDateTime(open.reviewedAt)}
                    </dd>
                  </>
                )}
                {open.rejectReason && (
                  <>
                    <dt>เหตุผลที่ไม่อนุมัติ</dt>
                    <dd>{open.rejectReason}</dd>
                  </>
                )}
              </dl>
              {mismatch(open) && (
                <div className="alert" role="note">
                  ยอดที่แจ้งโอนไม่ตรงกับยอดที่ต้องชำระ ต่างกัน{' '}
                  {baht(Math.abs(open.amount - (open.quote.payAmount ?? 0)))} บาท
                </div>
              )}
              <label>
                เหตุผลถ้าไม่อนุมัติ (ลูกค้าเห็นข้อความนี้)
                <input
                  maxLength={500}
                  placeholder="เช่น ยอดโอนไม่ครบ หรือไม่พบรายการโอนในบัญชี"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <div className="actions">
                <button
                  type="button"
                  className="btn primary"
                  disabled={busy || open.status === 'APPROVED'}
                  onClick={() => review(open, 'APPROVED')}
                >
                  อนุมัติ
                </button>
                <button
                  type="button"
                  className="btn danger"
                  disabled={busy || open.status === 'REJECTED'}
                  onClick={() => review(open, 'REJECTED')}
                >
                  ไม่อนุมัติ
                </button>
              </div>
              <div className="muted small">
                เมื่ออนุมัติ ใบขอราคาที่ยังไม่ถึงขั้นสั่งซื้อจะเปลี่ยนเป็น "ลูกค้ายืนยันสั่งซื้อ" ให้เอง
              </div>
            </div>
          </div>
        </section>
      )}

      {items && (
        <div className="chips" role="group" aria-label="กรองตามสถานะ">
          {FILTERS.map(([f, label]) => (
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

      <div className="card table-wrap" ref={fit.ref}>
        <table>
          <thead>
            <tr>
              <th>แจ้งเมื่อ</th>
              <th>ลูกค้า</th>
              <th>ใบขอราคา</th>
              <th className="num">ยอดโอน (บาท)</th>
              <th>โอนเมื่อ / เข้าบัญชี</th>
              <th>สถานะ</th>
              <th>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((p) => (
              <tr key={p.id}>
                <td>{thaiDateTime(p.createdAt)}</td>
                <td>
                  <div className="strong">{p.quote.customerName}</div>
                  <div className="muted small">{p.quote.phone}</div>
                </td>
                <td>
                  <Link className="link" to="/quotes">
                    #{p.quoteId}
                  </Link>
                </td>
                <td className="num">
                  <div className="strong">{baht(p.amount)}</div>
                  {mismatch(p) && <div className="muted small">ต้องชำระ {baht(p.quote.payAmount)}</div>}
                </td>
                <td>
                  <div>{thaiDateTime(p.paidAt)}</div>
                  <div className="muted small">{p.bankLabel}</div>
                </td>
                <td>
                  <span className={`badge pay-${p.status.toLowerCase()}`}>{PAYMENT_LABEL[p.status]}</span>
                  {p.reviewedBy && <div className="muted small">โดย {p.reviewedBy.name}</div>}
                </td>
                <td className="num">
                  <button
                    type="button"
                    className={`btn small${p.status === 'PENDING' ? ' primary' : ''}`}
                    onClick={() => {
                      setOpenId(p.id);
                      setError('');
                      setNotice('');
                      window.scrollTo({ top: 0 });
                    }}
                  >
                    {p.status === 'PENDING' ? 'ตรวจสลิป' : 'ดูสลิป'}
                  </button>
                </td>
              </tr>
            ))}
            {items && shown.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  {items.length === 0 ? 'ยังไม่มีรายการโอนเงินจากลูกค้า' : 'ไม่มีรายการในสถานะนี้'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={paged.page} pages={paged.pages} total={paged.total} size={fit.size} onPage={paged.setPage} />
    </>
  );
}
