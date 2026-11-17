import { ChangeEvent, useState } from 'react';
import { api, Media } from '../api';

const MAX_SIDE = 1600;
const KEEP_AS_IS_BYTES = 1024 * 1024;

/**
 * Phone photos are far larger than the storefront needs. Shrinks the long side
 * to 1600px and re-encodes as JPEG; small files are sent untouched.
 */
export async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= KEEP_AS_IS_BYTES) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d')!;
    // JPEG has no transparency: put see-through PNGs on white, not black.
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}

interface Props {
  productId: number;
  media: Media[];
  onChange: (media: Media[]) => void;
  onError: (message: string) => void;
}

/** Product pictures. Uploads, deletes and reordering are saved right away. */
export default function ProductImages({ productId, media, onChange, onError }: Props) {
  const [busy, setBusy] = useState('');
  const images = media.filter((m) => m.kind === 'IMAGE');
  const others = media.filter((m) => m.kind !== 'IMAGE');

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    onError('');
    let current = media;
    try {
      for (const [i, file] of files.entries()) {
        setBusy(`กำลังอัปโหลด ${i + 1}/${files.length}…`);
        const form = new FormData();
        form.append('file', await shrink(file), file.name);
        const added = await api<Media>(`/admin/products/${productId}/images`, 'POST', form);
        current = [...current, added];
        onChange(current);
      }
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy('');
    }
  };

  const remove = async (m: Media) => {
    if (!window.confirm('ลบรูปนี้ใช่ไหม? ลบแล้วกู้คืนไม่ได้')) return;
    onError('');
    setBusy('กำลังลบ…');
    try {
      await api(`/admin/media/${m.id}`, 'DELETE');
      onChange(media.filter((x) => x.id !== m.id));
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy('');
    }
  };

  const move = async (index: number, by: number) => {
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(index + by, 0, moved);
    const ordered = [...next, ...others];
    onError('');
    setBusy('กำลังบันทึกลำดับ…');
    try {
      await api(`/admin/products/${productId}/media-order`, 'PATCH', {
        ids: ordered.map((m) => m.id),
      });
      onChange(ordered);
    } catch (err) {
      onError((err as Error).message);
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="card pad">
      <div>
        <h2>รูปสินค้า</h2>
        <div className="muted small">
          รูปแรกเป็นรูปหลักที่แสดงในหน้ารายการสินค้า · การเพิ่ม ลบ และเรียงรูปมีผลทันที ไม่ต้องกดบันทึก
        </div>
      </div>
      {images.length > 0 && (
        <ul className="image-grid">
          {images.map((m, i) => (
            <li key={m.id}>
              <img src={m.url} alt={`รูปที่ ${i + 1}`} />
              {i === 0 && <span className="badge published">รูปหลัก</span>}
              <div className="actions">
                <button
                  type="button"
                  className="btn small"
                  aria-label={`เลื่อนรูปที่ ${i + 1} ไปก่อนหน้า`}
                  disabled={!!busy || i === 0}
                  onClick={() => move(i, -1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="btn small"
                  aria-label={`เลื่อนรูปที่ ${i + 1} ไปถัดไป`}
                  disabled={!!busy || i === images.length - 1}
                  onClick={() => move(i, 1)}
                >
                  →
                </button>
                <button
                  type="button"
                  className="btn small danger"
                  aria-label={`ลบรูปที่ ${i + 1}`}
                  disabled={!!busy}
                  onClick={() => remove(m)}
                >
                  ลบ
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {images.length === 0 && <div className="muted">ยังไม่มีรูปสินค้า</div>}
      <label>
        เพิ่มรูป (JPG, PNG หรือ WebP เลือกได้หลายรูป)
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={!!busy}
          onChange={upload}
        />
      </label>
      {busy && (
        <div className="muted" role="status">
          {busy}
        </div>
      )}
    </section>
  );
}
