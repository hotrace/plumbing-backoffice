import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  api,
  baht,
  Category,
  Media,
  PriceHistoryRow,
  Product,
  ProductStatus,
  thaiDate,
  Variant,
} from '../api';
import ProductImages from './ProductImages';

/** A variant row as edited in the table. Prices stay as text while typing. */
interface Row {
  key: string;
  id?: number;
  sku: string;
  supplierCode: string;
  sizeLabel: string;
  listPrice: string;
  sellPrice: string;
  laborPrice: string;
  unit: string;
  priceSource: string;
  isActive: boolean;
  dirty: boolean;
}

interface Fields {
  slug: string;
  nameTh: string;
  nameEn: string;
  description: string;
  unit: string;
  status: ProductStatus;
  categoryId: string;
}

const EMPTY: Fields = {
  slug: '',
  nameTh: '',
  nameEn: '',
  description: '',
  unit: 'ตัว',
  status: 'DRAFT',
  categoryId: '',
};

const UNITS = ['ตัว', 'ชุด', 'อัน', 'ท่อน', 'ม้วน', 'เมตร', 'จุด', 'หัว', 'ตร.ม.', 'ลบ.ม.', 'ชม.', 'กม.', 'กล่อง'];
const STATUSES: Array<[ProductStatus, string]> = [
  ['PUBLISHED', 'เปิดขาย แสดงราคา'],
  ['PRICE_ON_REQUEST', 'แสดงสินค้า แต่ให้สอบถามราคา'],
  ['DRAFT', 'ร่าง ไม่แสดงหน้าร้าน'],
];

const toRow = (v: Variant): Row => ({
  key: `v${v.id}`,
  id: v.id,
  sku: v.sku,
  supplierCode: v.supplierCode ?? '',
  sizeLabel: v.sizeLabel,
  listPrice: v.listPrice == null ? '' : String(v.listPrice),
  sellPrice: v.sellPrice == null ? '' : String(v.sellPrice),
  laborPrice: v.laborPrice == null ? '' : String(v.laborPrice),
  unit: v.unit ?? '',
  priceSource: v.priceSource ?? '',
  isActive: v.isActive,
  dirty: false,
});

const price = (text: string) => (text.trim() === '' ? null : Number(text));

const rowBody = (r: Row, sortOrder: number) => ({
  sku: r.sku.trim(),
  supplierCode: r.supplierCode.trim() || undefined,
  sizeLabel: r.sizeLabel.trim(),
  listPrice: price(r.listPrice),
  sellPrice: price(r.sellPrice),
  laborPrice: price(r.laborPrice),
  // Blank clears the override, so the size follows the product unit again.
  unit: r.unit.trim() || null,
  priceSource: r.priceSource.trim() || null,
  isActive: r.isActive,
  sortOrder,
});

let newRowSeq = 0;

export default function ProductEdit() {
  const { id } = useParams();
  const productId = id ? Number(id) : null;
  const navigate = useNavigate();

  const [fields, setFields] = useState<Fields>(EMPTY);
  const [specs, setSpecs] = useState<Array<[string, string]>>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [history, setHistory] = useState<PriceHistoryRow[] | null>(null);
  const [percent, setPercent] = useState('');
  const [loading, setLoading] = useState(!!productId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!productId) return;
    const p = await api<Product>(`/admin/products/${productId}`);
    setFields({
      slug: p.slug,
      nameTh: p.nameTh,
      nameEn: p.nameEn ?? '',
      description: p.description ?? '',
      unit: p.unit,
      status: p.status,
      categoryId: String(p.categoryId),
    });
    setSpecs(Object.entries(p.specs ?? {}).map(([k, v]) => [k, String(v)]));
    setRows(p.variants.map(toRow));
    setMedia(p.media ?? []);
    setRemoved([]);
    setHistory(null);
  }, [productId]);

  useEffect(() => {
    api<Category[]>('/admin/categories').then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    if (!productId) {
      setFields(EMPTY);
      setSpecs([]);
      setRows([]);
      setMedia([]);
      return;
    }
    setLoading(true);
    load()
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [productId, load]);

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((f) => ({ ...f, [key]: value }));

  const editRow = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch, dirty: true } : r)));

  const addRow = () =>
    setRows((rs) => [
      ...rs,
      {
        key: `n${++newRowSeq}`,
        sku: '',
        supplierCode: '',
        sizeLabel: '',
        listPrice: '',
        sellPrice: '',
        laborPrice: '',
        unit: '',
        priceSource: '',
        isActive: true,
        dirty: true,
      },
    ]);

  const removeRow = (row: Row) => {
    if (row.id && !window.confirm(`ลบ SKU ${row.sku} ใช่ไหม? จะลบจริงเมื่อกดบันทึก`)) return;
    if (row.id) setRemoved((ids) => [...ids, row.id!]);
    setRows((rs) => rs.filter((r) => r.key !== row.key));
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    const bad = rows.find(
      (r) =>
        !r.sku.trim() ||
        !r.sizeLabel.trim() ||
        [r.listPrice, r.sellPrice, r.laborPrice].some((t) => t.trim() !== '' && !(Number(t) >= 0)),
    );
    if (bad) {
      setError('ทุกแถวต้องมี SKU และขนาด และราคาต้องเป็นตัวเลขไม่ติดลบ');
      return;
    }
    if (
      fields.status === 'PUBLISHED' &&
      !rows.some((r) => r.isActive && (r.sellPrice.trim() !== '' || r.laborPrice.trim() !== ''))
    ) {
      setError('จะเปิดขายได้ต้องมีอย่างน้อยหนึ่งขนาดที่มีราคาขายหรือค่าแรง');
      return;
    }

    const body = {
      slug: fields.slug.trim(),
      nameTh: fields.nameTh.trim(),
      nameEn: fields.nameEn.trim() || undefined,
      description: fields.description.trim() || undefined,
      unit: fields.unit,
      status: fields.status,
      categoryId: Number(fields.categoryId),
      specs: Object.fromEntries(specs.filter(([k]) => k.trim()).map(([k, v]) => [k.trim(), v])),
    };

    setBusy(true);
    try {
      if (!productId) {
        const created = await api<Product>('/admin/products', 'POST', {
          ...body,
          variants: rows.map(rowBody),
        });
        navigate(`/products/${created.id}`, { replace: true });
        setNotice('เพิ่มสินค้าแล้ว');
        return;
      }
      await api(`/admin/products/${productId}`, 'PATCH', body);
      for (const variantId of removed) await api(`/admin/variants/${variantId}`, 'DELETE');
      for (const [i, r] of rows.entries()) {
        if (!r.dirty) continue;
        if (r.id) await api(`/admin/variants/${r.id}`, 'PATCH', rowBody(r, i));
        else await api(`/admin/products/${productId}/variants`, 'POST', rowBody(r, i));
      }
      await load();
      setNotice('บันทึกแล้ว');
    } catch (err) {
      setError((err as Error).message);
      // Some rows may already be saved; show what the server has now.
      if (productId) await load().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const adjust = async () => {
    const value = Number(percent);
    if (!productId || percent.trim() === '' || Number.isNaN(value) || value === 0) return;
    if (rows.some((r) => r.dirty) || removed.length) {
      setError('มีการแก้ไขที่ยังไม่ได้บันทึก กรุณาบันทึกก่อนปรับราคาทั้งกลุ่ม');
      return;
    }
    if (!window.confirm(`ปรับราคาขายทุกขนาดของสินค้านี้ ${value > 0 ? '+' : ''}${value}% ใช่ไหม?`)) return;
    setBusy(true);
    setError('');
    try {
      const res = await api<{ updated: number }>(`/admin/products/${productId}/adjust-prices`, 'POST', {
        percent: value,
      });
      await load();
      setPercent('');
      setNotice(`ปรับราคาแล้ว ${res.updated} รายการ`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!productId || !window.confirm('ลบสินค้านี้และทุกขนาดของสินค้าใช่ไหม? ลบแล้วกู้คืนไม่ได้')) return;
    setBusy(true);
    try {
      await api(`/admin/products/${productId}`, 'DELETE');
      navigate('/products');
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const showHistory = async () => {
    if (!productId) return;
    try {
      setHistory(await api<PriceHistoryRow[]>(`/admin/products/${productId}/price-history`));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (loading) return <div className="muted">กำลังโหลด…</div>;

  return (
    <form onSubmit={save}>
      <div className="page-head">
        <div>
          <div className="muted small">
            <Link to="/products" className="link">
              สินค้า
            </Link>{' '}
            / {productId ? 'แก้ไขสินค้า' : 'เพิ่มสินค้า'}
          </div>
          <h1>{fields.nameTh || 'สินค้าใหม่'}</h1>
        </div>
        <div className="actions">
          <Link to="/products" className="btn">
            ยกเลิก
          </Link>
          <button type="submit" className="btn primary" disabled={busy}>
            {busy ? 'กำลังบันทึก…' : 'บันทึก'}
          </button>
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

      <div className="edit-layout">
        <div className="edit-main">
          <section className="card pad">
            <h2>ข้อมูลทั่วไป</h2>
            <div className="grid2">
              <label>
                ชื่อสินค้า (ไทย)
                <input required value={fields.nameTh} onChange={(e) => set('nameTh', e.target.value)} />
              </label>
              <label>
                ชื่อสินค้า (English)
                <input value={fields.nameEn} onChange={(e) => set('nameEn', e.target.value)} />
              </label>
            </div>
            <div className="grid3">
              <label>
                หมวดหมู่
                <select
                  required
                  value={fields.categoryId}
                  onChange={(e) => set('categoryId', e.target.value)}
                >
                  <option value="">เลือกหมวดหมู่</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nameTh}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                หน่วยขาย
                <select value={fields.unit} onChange={(e) => set('unit', e.target.value)}>
                  {(UNITS.includes(fields.unit) ? UNITS : [fields.unit, ...UNITS]).map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              ชื่อในลิงก์หน้าร้าน (slug)
              <input
                required
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="ตัวพิมพ์เล็กภาษาอังกฤษ ตัวเลข และขีดกลาง เช่น pbp-saddle-clamp-hdpe"
                placeholder="เช่น pbp-saddle-clamp-hdpe"
                value={fields.slug}
                onChange={(e) => set('slug', e.target.value)}
              />
            </label>
            <label>
              รายละเอียด
              <textarea
                rows={3}
                value={fields.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </label>
          </section>

          {productId ? (
            <ProductImages
              productId={productId}
              media={media}
              onChange={setMedia}
              onError={setError}
            />
          ) : (
            <section className="card pad">
              <h2>รูปสินค้า</h2>
              <div className="muted">บันทึกสินค้าก่อน แล้วจึงเพิ่มรูปได้</div>
            </section>
          )}

          <section className="card pad">
            <div className="section-head">
              <div>
                <h2>ตัวเลือกสินค้าและราคา</h2>
                <div className="muted small">
                  ราคาทุกช่องเป็นราคาต่อหน่วย ไม่รวม VAT · ช่องหน่วยเว้นว่างได้ถ้าใช้หน่วยขายของสินค้า
                </div>
              </div>
              {productId && (
                <div className="adjust">
                  <label>
                    ปรับราคาขายทั้งกลุ่ม (%)
                    <input
                      type="number"
                      step="any"
                      placeholder="เช่น 5 หรือ -10"
                      value={percent}
                      onChange={(e) => setPercent(e.target.value)}
                    />
                  </label>
                  <button type="button" className="btn" onClick={adjust} disabled={busy}>
                    ปรับราคา
                  </button>
                </div>
              )}
            </div>
            <div className="table-wrap">
              <table className="variants">
                <thead>
                  <tr>
                    <th>SKU ของร้าน</th>
                    <th>ขนาด / ตัวเลือก</th>
                    <th>รหัสผู้ผลิต</th>
                    <th>ราคาตั้ง (บาท)</th>
                    <th>ราคาขาย (บาท)</th>
                    <th>ค่าแรง (บาท)</th>
                    <th>หน่วย</th>
                    <th>ที่มาของราคา</th>
                    <th>เปิดขาย</th>
                    <th>
                      <span className="sr-only">ลบ</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className={r.dirty ? 'dirty' : ''}>
                      <td>
                        <input
                          aria-label="SKU ของร้าน"
                          value={r.sku}
                          onChange={(e) => editRow(r.key, { sku: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="ขนาด"
                          value={r.sizeLabel}
                          onChange={(e) => editRow(r.key, { sizeLabel: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="รหัสผู้ผลิต"
                          value={r.supplierCode}
                          onChange={(e) => editRow(r.key, { supplierCode: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="ราคาตั้ง"
                          className="num"
                          type="number"
                          min="0"
                          step="0.01"
                          value={r.listPrice}
                          onChange={(e) => editRow(r.key, { listPrice: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="ราคาขาย"
                          className="num strong"
                          type="number"
                          min="0"
                          step="0.01"
                          value={r.sellPrice}
                          onChange={(e) => editRow(r.key, { sellPrice: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="ค่าแรง"
                          className="num"
                          type="number"
                          min="0"
                          step="0.01"
                          value={r.laborPrice}
                          onChange={(e) => editRow(r.key, { laborPrice: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="หน่วยของขนาดนี้"
                          className="unit-cell"
                          maxLength={30}
                          placeholder={fields.unit}
                          value={r.unit}
                          onChange={(e) => editRow(r.key, { unit: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="ที่มาของราคา"
                          maxLength={300}
                          value={r.priceSource}
                          onChange={(e) => editRow(r.key, { priceSource: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label="เปิดขาย"
                          type="checkbox"
                          checked={r.isActive}
                          onChange={(e) => editRow(r.key, { isActive: e.target.checked })}
                        />
                      </td>
                      <td>
                        <button type="button" className="btn small danger" onClick={() => removeRow(r)}>
                          ลบ
                        </button>
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={10} className="empty">
                        ยังไม่มีขนาดหรือตัวเลือก กด "เพิ่มขนาด" เพื่อเริ่ม
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div>
              <button type="button" className="btn dashed" onClick={addRow}>
                + เพิ่มขนาด
              </button>
            </div>
          </section>

          <section className="card pad">
            <h2>คุณสมบัติ</h2>
            {specs.map(([k, v], i) => (
              <div className="spec-row" key={i}>
                <input
                  aria-label="ชื่อคุณสมบัติ"
                  placeholder="เช่น วัสดุ"
                  value={k}
                  onChange={(e) => setSpecs(specs.map((s, j) => (j === i ? [e.target.value, s[1]] : s)))}
                />
                <input
                  aria-label="ค่า"
                  placeholder="เช่น Polypropylene"
                  value={v}
                  onChange={(e) => setSpecs(specs.map((s, j) => (j === i ? [s[0], e.target.value] : s)))}
                />
                <button
                  type="button"
                  className="btn small danger"
                  onClick={() => setSpecs(specs.filter((_, j) => j !== i))}
                >
                  ลบ
                </button>
              </div>
            ))}
            <div>
              <button type="button" className="btn dashed" onClick={() => setSpecs([...specs, ['', '']])}>
                + เพิ่มคุณสมบัติ
              </button>
            </div>
          </section>
        </div>

        <div className="edit-side">
          <section className="card pad">
            <fieldset>
              <legend>สถานะหน้าร้าน</legend>
              {STATUSES.map(([value, label]) => (
                <label key={value} className="radio">
                  <input
                    type="radio"
                    name="status"
                    checked={fields.status === value}
                    onChange={() => set('status', value)}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </section>

          {productId && (
            <section className="card pad">
              <h2>ประวัติการแก้ราคา</h2>
              {history === null ? (
                <button type="button" className="btn" onClick={showHistory}>
                  ดูประวัติ
                </button>
              ) : history.length === 0 ? (
                <div className="muted">ยังไม่มีการแก้ราคา</div>
              ) : (
                <ul className="history">
                  {history.map((h) => (
                    <li key={h.id}>
                      <div className="strong">
                        {h.variant.sizeLabel}: {baht(h.oldPrice)} → {baht(h.newPrice)}
                      </div>
                      <div className="muted small">
                        {thaiDate(h.changedAt)} · {h.changedBy?.name ?? 'ระบบ'}
                        {h.reason ? ` · ${h.reason}` : ''}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {productId && (
            <section className="card pad">
              <h2>ลบสินค้า</h2>
              <button type="button" className="btn danger" onClick={remove} disabled={busy}>
                ลบสินค้านี้
              </button>
            </section>
          )}
        </div>
      </div>
    </form>
  );
}
