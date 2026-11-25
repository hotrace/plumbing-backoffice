import { FormEvent, Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pager, useFitRows, usePaged } from '../paging';
import { api, baht, PriceList, PriceListVariant, STATUS_LABEL, thaiDate } from '../api';

export default function PriceLists() {
  const [items, setItems] = useState<PriceList[]>([]);
  const fit = useFitRows(64, items.length > 0);
  const paged = usePaged(items, fit.size);
  const [name, setName] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [vatIncluded, setVatIncluded] = useState(false);
  const [sourceFile, setSourceFile] = useState('');
  const [error, setError] = useState('');
  // The price list whose products are shown, and its SKUs once loaded.
  const [openId, setOpenId] = useState<number | null>(null);
  const [variants, setVariants] = useState<PriceListVariant[] | null>(null);

  const toggle = async (id: number) => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setVariants(null);
    setError('');
    try {
      setVariants(await api<PriceListVariant[]>(`/admin/price-lists/${id}/variants`));
    } catch (err) {
      setError((err as Error).message);
      setOpenId(null);
    }
  };

  const load = () =>
    api<PriceList[]>('/admin/price-lists')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api('/admin/price-lists', 'POST', {
        name: name.trim(),
        effectiveFrom,
        vatIncluded,
        sourceFile: sourceFile.trim() || undefined,
      });
      setName('');
      setEffectiveFrom('');
      setVatIncluded(false);
      setSourceFile('');
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ใบราคา</h1>
          <div className="muted">เอกสารราคาจากผู้ผลิตที่ใช้อ้างอิงราคาตั้งของสินค้า</div>
        </div>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      <form className="card pad inline-form" onSubmit={submit}>
        <label>
          ชื่อใบราคา
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          วันเริ่มใช้
          <input
            type="date"
            required
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
          />
        </label>
        <label>
          ไฟล์ต้นทาง
          <input
            placeholder="ชื่อไฟล์ PDF"
            value={sourceFile}
            onChange={(e) => setSourceFile(e.target.value)}
          />
        </label>
        <label className="radio">
          <input type="checkbox" checked={vatIncluded} onChange={(e) => setVatIncluded(e.target.checked)} />
          ราคารวม VAT แล้ว
        </label>
        <div className="actions">
          <button type="submit" className="btn primary">
            เพิ่มใบราคา
          </button>
        </div>
      </form>
      <div className="card table-wrap" ref={fit.ref}>
        <table>
          <thead>
            <tr>
              <th>ใบราคา</th>
              <th>วันเริ่มใช้</th>
              <th>ภาษี</th>
              <th>ไฟล์ต้นทาง</th>
              <th className="num">จำนวน SKU</th>
              <th>
                <span className="sr-only">รายละเอียด</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((p) => (
              <Fragment key={p.id}>
                <tr>
                  <td className="strong">{p.name}</td>
                  <td>{thaiDate(p.effectiveFrom)}</td>
                  <td>{p.vatIncluded ? 'รวม VAT' : 'ไม่รวม VAT'}</td>
                  <td className="muted small">{p.sourceFile ?? '–'}</td>
                  <td className="num">{p._count?.variants ?? 0}</td>
                  <td className="num">
                    <button
                      type="button"
                      className="btn small"
                      aria-expanded={openId === p.id}
                      onClick={() => toggle(p.id)}
                    >
                      {openId === p.id ? 'ซ่อนสินค้า' : 'ดูสินค้า'}
                    </button>
                  </td>
                </tr>
                {openId === p.id && (
                  <tr className="detail-row">
                    <td colSpan={6}>
                      {variants === null ? (
                        <div className="muted">กำลังโหลด…</div>
                      ) : variants.length === 0 ? (
                        <div className="muted">ยังไม่มีสินค้าที่อ้างอิงใบราคานี้</div>
                      ) : (
                        <table className="nested">
                          <thead>
                            <tr>
                              <th>สินค้า</th>
                              <th>ขนาด / ตัวเลือก</th>
                              <th>SKU</th>
                              <th>รหัสผู้ผลิต</th>
                              <th className="num">ราคาตั้ง (บาท)</th>
                              <th className="num">ราคาขาย (บาท)</th>
                              <th className="num">ค่าแรง (บาท)</th>
                              <th>หน่วย</th>
                              <th>สถานะ</th>
                            </tr>
                          </thead>
                          <tbody>
                            {variants.map((v, i) => (
                              <tr key={v.id}>
                                <td>
                                  {/* Name once per product, so a long list reads as groups. */}
                                  {variants[i - 1]?.product.id !== v.product.id && (
                                    <Link to={`/products/${v.product.id}`} className="link">
                                      {v.product.nameTh}
                                    </Link>
                                  )}
                                </td>
                                <td>{v.sizeLabel}</td>
                                <td className="muted small">{v.sku}</td>
                                <td className="muted small">{v.supplierCode ?? '–'}</td>
                                <td className="num">{baht(v.listPrice)}</td>
                                <td className="num strong">{baht(v.sellPrice)}</td>
                                <td className="num">{baht(v.laborPrice)}</td>
                                <td>{v.unit ?? v.product.unit}</td>
                                <td>
                                  {v.isActive ? STATUS_LABEL[v.product.status] : 'ปิดขายขนาดนี้'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {items.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  ยังไม่มีใบราคา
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
