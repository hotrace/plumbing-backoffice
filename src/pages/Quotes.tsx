import { useEffect, useState } from 'react';
import { api, baht, Quote, QuoteStatus, thaiDate } from '../api';

const LABEL: Record<QuoteStatus, string> = {
  NEW: 'ใหม่',
  IN_PROGRESS: 'กำลังดำเนินการ',
  QUOTED: 'ส่งใบเสนอราคาแล้ว',
  CLOSED: 'ปิดงาน',
};

export default function Quotes() {
  const [items, setItems] = useState<Quote[] | null>(null);
  const [error, setError] = useState('');

  const load = () =>
    api<Quote[]>('/admin/quote-requests')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const setStatus = async (id: number, status: QuoteStatus) => {
    setError('');
    try {
      await api(`/admin/quote-requests/${id}`, 'PATCH', { status });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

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
      {items?.length === 0 && <div className="card pad empty">ยังไม่มีใบขอราคา</div>}
      {items?.map((quote) => (
        <section className="card pad quote" key={quote.id}>
          <div className="section-head">
            <div>
              <h2>
                #{quote.id} · {quote.customerName}
              </h2>
              <div className="muted small">
                {thaiDate(quote.createdAt)} · โทร {quote.phone}
                {quote.email ? ` · ${quote.email}` : ''}
              </div>
            </div>
            <label>
              สถานะ
              <select
                value={quote.status}
                onChange={(e) => setStatus(quote.id, e.target.value as QuoteStatus)}
              >
                {(Object.keys(LABEL) as QuoteStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {quote.note && <p>{quote.note}</p>}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>สินค้า</th>
                  <th>ขนาด</th>
                  <th>SKU</th>
                  <th className="num">จำนวน</th>
                  <th className="num">ราคาขาย/หน่วย (บาท)</th>
                </tr>
              </thead>
              <tbody>
                {quote.items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.variant.product.nameTh}</td>
                    <td>{item.variant.sizeLabel}</td>
                    <td className="muted small">{item.variant.sku}</td>
                    <td className="num">
                      {item.quantity} {item.variant.product.unit}
                    </td>
                    <td className="num">{baht(item.variant.sellPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
