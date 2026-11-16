import { FormEvent, useEffect, useState } from 'react';
import { api, Brand, PriceList, thaiDate } from '../api';

export default function PriceLists() {
  const [items, setItems] = useState<PriceList[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [name, setName] = useState('');
  const [brandId, setBrandId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [vatIncluded, setVatIncluded] = useState(false);
  const [sourceFile, setSourceFile] = useState('');
  const [error, setError] = useState('');

  const load = () =>
    api<PriceList[]>('/admin/price-lists')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
    api<Brand[]>('/admin/brands').then(setBrands).catch(() => {});
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api('/admin/price-lists', 'POST', {
        name: name.trim(),
        brandId: brandId ? Number(brandId) : undefined,
        effectiveFrom,
        vatIncluded,
        sourceFile: sourceFile.trim() || undefined,
      });
      setName('');
      setBrandId('');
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
          แบรนด์
          <select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
            <option value="">ไม่ระบุ</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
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
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>ใบราคา</th>
              <th>แบรนด์</th>
              <th>วันเริ่มใช้</th>
              <th>ภาษี</th>
              <th>ไฟล์ต้นทาง</th>
              <th className="num">จำนวน SKU</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td className="strong">{p.name}</td>
                <td>{p.brand?.name ?? '–'}</td>
                <td>{thaiDate(p.effectiveFrom)}</td>
                <td>{p.vatIncluded ? 'รวม VAT' : 'ไม่รวม VAT'}</td>
                <td className="muted small">{p.sourceFile ?? '–'}</td>
                <td className="num">{p._count?.variants ?? 0}</td>
              </tr>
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
    </>
  );
}
