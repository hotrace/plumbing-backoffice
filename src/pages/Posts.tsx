import { FormEvent, useEffect, useState } from 'react';
import { Pager, useFitRows, usePaged } from '../paging';
import { api, Post, PostKind, thaiDate } from '../api';
import { shrink } from './ProductImages';

const KIND: Record<PostKind, string> = { NEWS: 'ข่าวสาร', PROMOTION: 'โปรโมชั่น' };

interface Form {
  kind: PostKind;
  title: string;
  body: string;
  isPublished: boolean;
  startsOn: string;
  endsOn: string;
}

const EMPTY: Form = { kind: 'NEWS', title: '', body: '', isPublished: true, startsOn: '', endsOn: '' };

// The shop works on Thai time: a period runs from the start of the first day to the end of the last.
const toDay = (iso: string | null) =>
  iso ? new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10) : '';
const dayStart = (day: string) => (day ? `${day}T00:00:00+07:00` : null);
const dayEnd = (day: string) => (day ? `${day}T23:59:59+07:00` : null);

/** What customers see right now, given the publish switch and the showing period. */
function state(p: Post): { label: string; badge: string } {
  if (!p.isPublished) return { label: 'ร่าง', badge: 'draft' };
  const now = Date.now();
  if (p.startsAt && new Date(p.startsAt).getTime() > now) return { label: 'รอถึงวันเริ่ม', badge: 'price_on_request' };
  if (p.endsAt && new Date(p.endsAt).getTime() < now) return { label: 'หมดช่วงแสดง', badge: 'draft' };
  return { label: 'กำลังแสดง', badge: 'published' };
}

const period = (p: Post) =>
  !p.startsAt && !p.endsAt
    ? 'ไม่กำหนด'
    : `${p.startsAt ? thaiDate(p.startsAt) : 'เริ่มทันที'} – ${p.endsAt ? thaiDate(p.endsAt) : 'ไม่มีวันสิ้นสุด'}`;

/** News and promotions for the storefront home page. */
export default function Posts() {
  const [items, setItems] = useState<Post[] | null>(null);
  const fit = useFitRows(70, !!items?.length);
  const paged = usePaged(items, fit.size);
  // null = form closed, 'new' = adding, otherwise the post being edited.
  const [editing, setEditing] = useState<Post | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [file, setFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = () =>
    api<Post[]>('/admin/posts')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const open = (target: Post | 'new') => {
    setEditing(target);
    setFile(null);
    setRemoveImage(false);
    setError('');
    setNotice('');
    setForm(
      target === 'new'
        ? EMPTY
        : {
            kind: target.kind,
            title: target.title,
            body: target.body,
            isPublished: target.isPublished,
            startsOn: toDay(target.startsAt),
            endsOn: toDay(target.endsAt),
          },
    );
    window.scrollTo({ top: 0 });
  };

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (form.startsOn && form.endsOn && form.endsOn < form.startsOn) {
      setError('วันสิ้นสุดต้องไม่ก่อนวันเริ่ม');
      return;
    }
    setBusy(true);
    setError('');
    const body = {
      kind: form.kind,
      title: form.title.trim(),
      body: form.body,
      isPublished: form.isPublished,
      startsAt: dayStart(form.startsOn),
      endsAt: dayEnd(form.endsOn),
    };
    try {
      const saved =
        editing === 'new'
          ? await api<Post>('/admin/posts', 'POST', body)
          : await api<Post>(`/admin/posts/${editing.id}`, 'PATCH', body);
      // From here the text is saved; keep editing this post if the picture step fails.
      setEditing(saved);
      if (file) {
        const data = new FormData();
        data.append('file', await shrink(file), file.name);
        await api(`/admin/posts/${saved.id}/image`, 'POST', data);
      } else if (removeImage && saved.imageUrl) {
        await api(`/admin/posts/${saved.id}/image`, 'DELETE');
      }
      setEditing(null);
      setNotice(`บันทึก "${body.title}" แล้ว`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      await load();
      setBusy(false);
    }
  };

  const remove = async (post: Post) => {
    if (!window.confirm(`ลบ "${post.title}" ใช่ไหม? ลบแล้วกู้คืนไม่ได้`)) return;
    setError('');
    setNotice('');
    try {
      await api(`/admin/posts/${post.id}`, 'DELETE');
      if (editing !== 'new' && editing?.id === post.id) setEditing(null);
      setNotice(`ลบ "${post.title}" แล้ว`);
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const currentImage = editing && editing !== 'new' ? editing.imageUrl : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>ข่าวสารและโปรโมชั่น</h1>
          <div className="muted">แสดงที่หน้าหลักของหน้าร้าน รายการใหม่สุดอยู่ก่อน</div>
        </div>
        {!editing && (
          <button type="button" className="btn primary" onClick={() => open('new')}>
            + เพิ่มรายการ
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
          <h2>{editing === 'new' ? 'เพิ่มรายการ' : `แก้ไขรายการ #${editing.id}`}</h2>
          <fieldset>
            <legend>ประเภท</legend>
            {(Object.keys(KIND) as PostKind[]).map((k) => (
              <label key={k} className="radio">
                <input type="radio" name="kind" checked={form.kind === k} onChange={() => set('kind', k)} />
                {KIND[k]}
              </label>
            ))}
          </fieldset>
          <label>
            หัวข้อ
            <input required maxLength={200} value={form.title} onChange={(e) => set('title', e.target.value)} />
          </label>
          <label>
            รายละเอียด
            <textarea rows={6} maxLength={20000} value={form.body} onChange={(e) => set('body', e.target.value)} />
          </label>
          <div className="grid2">
            <label>
              เริ่มแสดงวันที่ (เว้นว่าง = ทันที)
              <input type="date" value={form.startsOn} onChange={(e) => set('startsOn', e.target.value)} />
            </label>
            <label>
              แสดงถึงวันที่ (เว้นว่าง = ไม่มีวันสิ้นสุด)
              <input type="date" value={form.endsOn} onChange={(e) => set('endsOn', e.target.value)} />
            </label>
          </div>
          {currentImage && !file && !removeImage && (
            <div className="post-image">
              <img src={currentImage} alt="รูปปัจจุบัน" />
              <button type="button" className="btn small danger" onClick={() => setRemoveImage(true)}>
                เอารูปออก
              </button>
            </div>
          )}
          {removeImage && !file && <div className="muted">รูปจะถูกเอาออกเมื่อกดบันทึก</div>}
          <label>
            {currentImage ? 'เปลี่ยนรูป (JPG, PNG หรือ WebP)' : 'รูปประกอบ (JPG, PNG หรือ WebP ไม่ใส่ก็ได้)'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label className="radio">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(e) => set('isPublished', e.target.checked)}
            />
            เผยแพร่บนหน้าร้าน (เอาเครื่องหมายออกเพื่อเก็บเป็นร่าง)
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
              <th>
                <span className="sr-only">รูป</span>
              </th>
              <th>หัวข้อ</th>
              <th>ประเภท</th>
              <th>ช่วงที่แสดง</th>
              <th>สถานะ</th>
              <th>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {paged.rows.map((p) => {
              const s = state(p);
              return (
                <tr key={p.id}>
                  <td className="post-thumb">{p.imageUrl && <img src={p.imageUrl} alt="" />}</td>
                  <td>
                    <div className="strong">{p.title}</div>
                    <div className="muted small">เพิ่มเมื่อ {thaiDate(p.createdAt)}</div>
                  </td>
                  <td>{KIND[p.kind]}</td>
                  <td>{period(p)}</td>
                  <td>
                    <span className={`badge ${s.badge}`}>{s.label}</span>
                  </td>
                  <td className="num">
                    <span className="actions end">
                      <button type="button" className="btn small" onClick={() => open(p)}>
                        แก้ไข
                      </button>
                      <button type="button" className="btn small danger" onClick={() => remove(p)}>
                        ลบ
                      </button>
                    </span>
                  </td>
                </tr>
              );
            })}
            {items && items.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  ยังไม่มีข่าวสารหรือโปรโมชั่น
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
