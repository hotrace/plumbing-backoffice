import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, baht, Brand, Category, Page, ProductRow, ProductStatus, STATUS_LABEL } from '../api';

const PAGE_SIZE = 50;

export function StatusBadge({ status }: { status: ProductStatus }) {
  return <span className={`badge ${status.toLowerCase()}`}>{STATUS_LABEL[status]}</span>;
}

export default function Products() {
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page<ProductRow> | null>(null);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Brand[]>('/admin/brands').then(setBrands).catch(() => {});
    api<Category[]>('/admin/categories').then(setCategories).catch(() => {});
  }, []);

  // Wait until typing pauses before searching.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    if (search) params.set('q', search);
    if (categoryId) params.set('categoryId', categoryId);
    if (brandId) params.set('brandId', brandId);
    if (status) params.set('status', status);
    let stale = false;
    api<Page<ProductRow>>(`/admin/products?${params}`)
      .then((d) => {
        if (!stale) {
          setData(d);
          setError('');
        }
      })
      .catch((e) => !stale && setError(e.message));
    return () => {
      stale = true;
    };
  }, [search, categoryId, brandId, status, page]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  const price = (r: ProductRow) =>
    r.priceFrom == null
      ? '–'
      : r.priceFrom === r.priceTo
        ? baht(r.priceFrom)
        : `${baht(r.priceFrom)} – ${baht(r.priceTo)}`;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>สินค้า</h1>
          <div className="muted">{data ? `${data.total} กลุ่มสินค้า` : ' '}</div>
        </div>
        <Link to="/products/new" className="btn primary">
          + เพิ่มสินค้า
        </Link>
      </div>

      <div className="card filters">
        <input
          type="search"
          aria-label="ค้นหาสินค้า"
          placeholder="ค้นหาชื่อสินค้า รหัส SKU หรือรหัสผู้ผลิต"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label="หมวดหมู่"
          value={categoryId}
          onChange={(e) => (setCategoryId(e.target.value), setPage(1))}
        >
          <option value="">ทุกหมวดหมู่</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nameTh}
            </option>
          ))}
        </select>
        <select
          aria-label="แบรนด์"
          value={brandId}
          onChange={(e) => (setBrandId(e.target.value), setPage(1))}
        >
          <option value="">ทุกแบรนด์</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          aria-label="สถานะ"
          value={status}
          onChange={(e) => (setStatus(e.target.value), setPage(1))}
        >
          <option value="">ทุกสถานะ</option>
          <option value="PUBLISHED">เปิดขาย</option>
          <option value="PRICE_ON_REQUEST">สอบถามราคา</option>
          <option value="DRAFT">ร่าง</option>
        </select>
      </div>

      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>สินค้า</th>
              <th>แบรนด์</th>
              <th>หมวดหมู่</th>
              <th className="num">จำนวน SKU</th>
              <th className="num">ราคาขาย (บาท)</th>
              <th>สถานะ</th>
              <th>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="strong">{r.nameTh}</div>
                  <div className="muted small">{r.nameEn}</div>
                </td>
                <td>{r.brand.name}</td>
                <td>{r.category.nameTh}</td>
                <td className="num">{r.variantCount}</td>
                <td className="num strong">{price(r)}</td>
                <td>
                  <StatusBadge status={r.status} />
                </td>
                <td className="num">
                  <Link to={`/products/${r.id}`} className="link">
                    แก้ไข
                  </Link>
                </td>
              </tr>
            ))}
            {data && data.items.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  ไม่พบสินค้าตามเงื่อนไขที่เลือก
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="pager">
          <button type="button" className="btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ก่อนหน้า
          </button>
          <span>
            หน้า {page} / {pages}
          </span>
          <button type="button" className="btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            ถัดไป
          </button>
        </div>
      )}
    </>
  );
}
