import { FormEvent, useEffect, useState } from 'react';
import { api, Banner } from '../api';
import { Pager, useFitRows, usePaged } from '../paging';
import { shrink } from './ProductImages';

interface Form {
  title: string;
  linkUrl: string;
  isActive: boolean;
}

const EMPTY: Form = { title: '', linkUrl: '', isActive: true };
const LINK_OK = /^(\/(?!\/)|https?:\/\/)/i;

/** Banner pictures at the top of the storefront home page. */
export default function Banners() {
  const [items, setItems] = useState<Banner[] | null>(null);
  // null = form closed, 'new' = adding, otherwise the banner being edited.
  const [editing, setEditing] = useState<Banner | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fit = useFitRows(86, !!items?.length);
  const paged = usePaged(items, fit.size);

  const load = () =>
    api<Banner[]>('/admin/banners')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const open = (target: Banner | 'new') => {
    setEditing(target);
    setFile(null);
    setError('');
    setNotice('');
    setForm(
      target === 'new'
        ? EMPTY
        : { title: target.title, linkUrl: target.linkUrl ?? '', isActive: target.isActive },
    );
    window.scrollTo({ top: 0 });
  };

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const linkUrl = form.linkUrl.trim();
    if (linkUrl && !LINK_OK.test(linkUrl)) {
      setError('ลิงก์ต้องขึ้นต้นด้วย / (หน้าในเว็บร้าน เช่น /products) หรือ http:// หรือ https://');
      return;
    }
    if (editing === 'new' && !file) {
      setError('กรุณาเลือกรูปแบนเนอร์');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (editing === 'new') {
        const data = new FormData();
        data.append('file', await shrink(file!), file!.name);
        data.append('title', form.title.trim());
        data.append('linkUrl', linkUrl);
        const added = await api<Banner>('/admin/banners', 'POST', data);
        // New banners start switched on; turn it off if the box was unticked.
        if (!form.isActive) await api(`/admin/banners/${added.id}`, 'PATCH', { isActive: false });
      } else {
        await api(`/admin/banners/${editing.id}`, 'PATCH', {
          title: form.title.trim(),
          linkUrl: linkUrl || null,
          isActive: form.isActive,
        });
        if (file) {
          const data = new FormData();
          data.append('file', await shrink(file), file.name);
          await api(`/admin/banners/${editing.id}/image`, 'POST', data);
        }
      }
      setEditing(null);
      setNotice('บันทึกแบนเนอร์แล้ว');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      await load();
      setBusy(false);
    }
  };

  const run = async (work: () => Promise<unknown>, done?: string) => {
    setError('');
    setNotice('');
    try {
      await work();
      if (done) setNotice(done);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      await load();
    }
  };

  const toggle = (b: Banner) =>
    run(() => api(`/admin/banners/${b.id}`, 'PATCH', { isActive: !b.isActive }));

  /** Swaps a banner with its neighbour: -1 moves it up, 1 moves it down. */
  const move = (index: number, step: -1 | 1) => {
    if (!items) return;
    const ids = items.map((b) => b.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    return run(() => api('/admin/banners/order', 'PATCH', { ids }));
  };

  const remove = (b: Banner) => {
    if (!window.confirm(`ลบแบนเนอร์${b.title ? ` "${b.title}"` : 'นี้'} ใช่ไหม? ลบแล้วกู้คืนไม่ได้`)) return;
    if (editing !== 'new' && editing?.id === b.id) setEditing(null);
    return run(() => api(`/admin/banners/${b.id}`, 'DELETE'), 'ลบแบนเนอร์แล้ว');
  };

  const currentImage = editing && editing !== 'new' ? editing.imageUrl : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>แบนเนอร์หน้าแรก</h1>
          <div className="muted">
            รูปด้านบนสุดของหน้าแรกหน้าร้าน ถ้ามีหลายรูปจะเลื่อนสลับกันตามลำดับในตาราง
          </div>
        </div>
        {!editing && (
          <button type="button" className="btn primary" onClick={() => open('new')}>
            + เพิ่มแบนเนอร์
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
          <h2>{editing === 'new' ? 'เพิ่มแบนเนอร์' : `แก้ไขแบนเนอร์ #${editing.id}`}</h2>
          {currentImage && !file && (
            <div className="post-image">
              <img src={currentImage} alt="รูปปัจจุบัน" className="banner-preview" />
            </div>
          )}
          <label>
            {currentImage ? 'เปลี่ยนรูป (JPG, PNG หรือ WebP)' : 'รูปแบนเนอร์ (JPG, PNG หรือ WebP)'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <span className="muted small">
              แนะนำรูปแนวนอนสัดส่วน 3:1 เช่น 1600 × 533 พิกเซล ส่วนที่เกินสัดส่วนนี้จะถูกตัดขอบ
            </span>
          </label>
          <label>
            คำอธิบายรูป (ไม่แสดงบนรูป ใช้สำหรับผู้ใช้โปรแกรมอ่านหน้าจอ)
            <input maxLength={200} value={form.title} onChange={(e) => set('title', e.target.value)} />
          </label>
          <label>
            ลิงก์เมื่อกดที่รูป (ไม่ใส่ก็ได้)
            <input
              maxLength={500}
              placeholder="เช่น /products หรือ /news/3"
              value={form.linkUrl}
              onChange={(e) => set('linkUrl', e.target.value)}
            />
          </label>
          <label className="radio">
            <input type="checkbox" checked={form.isActive} onChange={(e) => set('isActive', e.target.checked)} />
            แสดงบนหน้าร้าน
          </label>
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

      <div className="card table-wrap" ref={fit.ref}>
        <table>
          <thead>
            <tr>
              <th>ลำดับ</th>
              <th>รูป</th>
              <th>คำอธิบาย / ลิงก์</th>
              <th>สถานะ</th>
              <th>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((b, i) => {
              const index = paged.first + i;
              return (
                <tr key={b.id}>
                  <td>
                    <span className="actions">
                      <span className="strong">{index + 1}</span>
                      <button
                        type="button"
                        className="btn small"
                        aria-label="เลื่อนขึ้น"
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn small"
                        aria-label="เลื่อนลง"
                        disabled={index === (items?.length ?? 0) - 1}
                        onClick={() => move(index, 1)}
                      >
                        ↓
                      </button>
                    </span>
                  </td>
                  <td className="banner-thumb">
                    <img src={b.imageUrl} alt="" />
                  </td>
                  <td>
                    <div className="strong">{b.title || '–'}</div>
                    <div className="muted small">{b.linkUrl ?? 'ไม่มีลิงก์'}</div>
                  </td>
                  <td>
                    <span className={`badge ${b.isActive ? 'published' : 'draft'}`}>
                      {b.isActive ? 'กำลังแสดง' : 'ซ่อนอยู่'}
                    </span>
                  </td>
                  <td className="num">
                    <span className="actions end">
                      <button type="button" className="btn small" onClick={() => toggle(b)}>
                        {b.isActive ? 'ซ่อน' : 'แสดง'}
                      </button>
                      <button type="button" className="btn small" onClick={() => open(b)}>
                        แก้ไข
                      </button>
                      <button type="button" className="btn small danger" onClick={() => remove(b)}>
                        ลบ
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
            {items && items.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  ยังไม่มีแบนเนอร์ หน้าแรกจะแสดงแถบข้อความต้อนรับตามปกติ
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
