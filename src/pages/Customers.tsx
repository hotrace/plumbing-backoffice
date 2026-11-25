import { FormEvent, useEffect, useState } from 'react';
import { Pager, useFitRows, usePaged } from '../paging';
import { api, Customer, thaiDate } from '../api';

interface Form {
  name: string;
  phone: string;
  email: string;
  company: string;
  address: string;
  password: string;
  isActive: boolean;
}

const EMPTY: Form = {
  name: '',
  phone: '',
  email: '',
  company: '',
  address: '',
  password: '',
  isActive: true,
};

/** Storefront members: who signed up, plus adding and editing accounts by hand. */
export default function Customers() {
  const [items, setItems] = useState<Customer[] | null>(null);
  const fit = useFitRows(68, !!items?.length);
  const paged = usePaged(items, fit.size);
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  // null = form closed, 'new' = adding, otherwise the member being edited.
  const [editing, setEditing] = useState<Customer | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = (term: string) =>
    api<Customer[]>(`/admin/customers${term ? `?q=${encodeURIComponent(term)}` : ''}`)
      .then(setItems)
      .catch((e) => setError(e.message));

  // Wait until typing pauses before searching.
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    load(search);
  }, [search]);

  const open = (target: Customer | 'new') => {
    setEditing(target);
    setError('');
    setNotice('');
    setForm(
      target === 'new'
        ? EMPTY
        : {
            name: target.name,
            phone: target.phone,
            email: target.email,
            company: target.company ?? '',
            address: target.address ?? '',
            password: '',
            isActive: target.isActive,
          },
    );
    window.scrollTo({ top: 0 });
  };

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setError('');
    const fields = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      company: form.company.trim(),
      address: form.address.trim(),
    };
    try {
      if (editing === 'new') {
        await api('/admin/customers', 'POST', { ...fields, password: form.password });
        setNotice(`เพิ่มสมาชิก ${fields.name} แล้ว`);
      } else {
        await api(`/admin/customers/${editing.id}`, 'PATCH', {
          ...fields,
          isActive: form.isActive,
          // Blank means "keep the current password".
          ...(form.password ? { password: form.password } : {}),
        });
        setNotice(`บันทึกข้อมูล ${fields.name} แล้ว`);
      }
      setEditing(null);
      await load(search);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>สมาชิก</h1>
          <div className="muted">ลูกค้าที่สมัครสมาชิกจากหน้าร้าน{items ? ` · ${items.length} คน` : ''}</div>
        </div>
        {!editing && (
          <button type="button" className="btn primary" onClick={() => open('new')}>
            + เพิ่มสมาชิก
          </button>
        )}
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

      {editing && (
        <form className="card pad" onSubmit={save}>
          <h2>{editing === 'new' ? 'เพิ่มสมาชิก' : `แก้ไขสมาชิก #${editing.id}`}</h2>
          <div className="grid3">
            <label>
              ชื่อ-นามสกุล
              <input required maxLength={200} value={form.name} onChange={(e) => set('name', e.target.value)} />
            </label>
            <label>
              เบอร์โทร
              <input
                required
                type="tel"
                minLength={6}
                maxLength={30}
                value={form.phone}
                onChange={(e) => set('phone', e.target.value)}
              />
            </label>
            <label>
              อีเมล (ใช้เข้าสู่ระบบ)
              <input
                required
                type="email"
                maxLength={200}
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
              />
            </label>
          </div>
          <div className="grid2">
            <label>
              ชื่อบริษัท / ร้าน
              <input maxLength={200} value={form.company} onChange={(e) => set('company', e.target.value)} />
            </label>
            <label>
              {editing === 'new' ? 'รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)' : 'ตั้งรหัสผ่านใหม่ (เว้นว่างถ้าไม่เปลี่ยน)'}
              <input
                type="password"
                required={editing === 'new'}
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
              />
            </label>
          </div>
          <label>
            ที่อยู่จัดส่ง
            <textarea rows={2} maxLength={1000} value={form.address} onChange={(e) => set('address', e.target.value)} />
          </label>
          {editing !== 'new' && (
            <label className="radio">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
              เปิดใช้งาน (เอาเครื่องหมายออกเพื่อระงับ สมาชิกจะเข้าสู่ระบบไม่ได้)
            </label>
          )}
          <div className="actions">
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? 'กำลังบันทึก…' : 'บันทึก'}
            </button>
            <button type="button" className="btn" onClick={() => setEditing(null)}>
              ยกเลิก
            </button>
          </div>
        </form>
      )}

      <div className="card filters one">
        <input
          type="search"
          aria-label="ค้นหาสมาชิก"
          placeholder="ค้นหาชื่อ อีเมล เบอร์โทร หรือบริษัท"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="card table-wrap" ref={fit.ref}>
        <table>
          <thead>
            <tr>
              <th>สมาชิก</th>
              <th>ติดต่อ</th>
              <th>บริษัท / ร้าน</th>
              <th className="num">ใบขอราคา</th>
              <th>สมัครเมื่อ</th>
              <th>สถานะ</th>
              <th>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <div className="strong">{c.name}</div>
                  <div className="muted small">#{c.id}</div>
                </td>
                <td>
                  <div>{c.email}</div>
                  <div className="muted small">{c.phone}</div>
                </td>
                <td>{c.company ?? '–'}</td>
                <td className="num">{c._count.quotes}</td>
                <td>{thaiDate(c.createdAt)}</td>
                <td>
                  <span className={`badge ${c.isActive ? 'published' : 'draft'}`}>
                    {c.isActive ? 'ใช้งาน' : 'ระงับ'}
                  </span>
                </td>
                <td className="num">
                  <button type="button" className="btn small" onClick={() => open(c)}>
                    แก้ไข
                  </button>
                </td>
              </tr>
            ))}
            {items && items.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  {search ? 'ไม่พบสมาชิกที่ค้นหา' : 'ยังไม่มีสมาชิก'}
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
