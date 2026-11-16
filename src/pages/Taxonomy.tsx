import { FormEvent, useEffect, useState } from 'react';
import { api } from '../api';

interface Column {
  key: string;
  label: string;
  required?: boolean;
  placeholder?: string;
}

interface Item {
  id: number;
  _count?: { products: number };
  [key: string]: unknown;
}

const SLUG_PATTERN = '[a-z0-9]+(-[a-z0-9]+)*';

/** List + add/edit/delete for a simple lookup table (brands, categories). */
function Crud({ title, path, columns }: { title: string; path: string; columns: Column[] }) {
  const blank = Object.fromEntries(columns.map((c) => [c.key, '']));
  const [items, setItems] = useState<Item[]>([]);
  const [form, setForm] = useState<Record<string, string>>(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState('');

  const load = () =>
    api<Item[]>(path)
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  const reset = () => {
    setForm(blank);
    setEditing(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const body = Object.fromEntries(
      columns.map((c) => [c.key, form[c.key].trim()]).filter(([k, v]) => v !== '' || editing),
    );
    try {
      if (editing) await api(`${path}/${editing}`, 'PATCH', body);
      else await api(path, 'POST', body);
      reset();
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const edit = (item: Item) => {
    setEditing(item.id);
    setForm(Object.fromEntries(columns.map((c) => [c.key, String(item[c.key] ?? '')])));
  };

  const remove = async (item: Item) => {
    if (!window.confirm('ลบรายการนี้ใช่ไหม?')) return;
    setError('');
    try {
      await api(`${path}/${item.id}`, 'DELETE');
      if (editing === item.id) reset();
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1>{title}</h1>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      <form className="card pad inline-form" onSubmit={submit}>
        {columns.map((c) => (
          <label key={c.key}>
            {c.label}
            <input
              required={c.required}
              pattern={c.key === 'slug' ? SLUG_PATTERN : undefined}
              title={c.key === 'slug' ? 'ตัวพิมพ์เล็กภาษาอังกฤษ ตัวเลข และขีดกลาง' : undefined}
              placeholder={c.placeholder}
              value={form[c.key]}
              onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
            />
          </label>
        ))}
        <div className="actions">
          <button type="submit" className="btn primary">
            {editing ? 'บันทึกการแก้ไข' : 'เพิ่ม'}
          </button>
          {editing && (
            <button type="button" className="btn" onClick={reset}>
              ยกเลิก
            </button>
          )}
        </div>
      </form>
      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key}>{c.label}</th>
              ))}
              <th className="num">จำนวนสินค้า</th>
              <th>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                {columns.map((c) => (
                  <td key={c.key}>{String(item[c.key] ?? '')}</td>
                ))}
                <td className="num">{item._count?.products ?? 0}</td>
                <td className="num">
                  <button type="button" className="btn small" onClick={() => edit(item)}>
                    แก้ไข
                  </button>{' '}
                  <button type="button" className="btn small danger" onClick={() => remove(item)}>
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export const Brands = () => (
  <Crud
    title="แบรนด์"
    path="/admin/brands"
    columns={[
      { key: 'name', label: 'ชื่อแบรนด์', required: true, placeholder: 'เช่น PBP' },
      { key: 'nameTh', label: 'ชื่อไทย', placeholder: 'เช่น พีบีพี' },
      { key: 'slug', label: 'slug', required: true, placeholder: 'เช่น pbp' },
      { key: 'manufacturer', label: 'ผู้ผลิต' },
    ]}
  />
);

export const Categories = () => (
  <Crud
    title="หมวดหมู่"
    path="/admin/categories"
    columns={[
      { key: 'nameTh', label: 'ชื่อหมวดหมู่ (ไทย)', required: true, placeholder: 'เช่น ท่อ HDPE' },
      { key: 'nameEn', label: 'ชื่อ (English)' },
      { key: 'slug', label: 'slug', required: true, placeholder: 'เช่น hdpe-pipe' },
    ]}
  />
);
