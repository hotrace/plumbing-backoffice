import { FormEvent, useEffect, useState } from 'react';
import { api, BankAccount } from '../api';

interface Form {
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string;
  isActive: boolean;
}

const EMPTY: Form = { bankName: '', accountName: '', accountNumber: '', branch: '', isActive: true };

/** The shop's bank accounts that customers transfer money to. */
export default function BankAccounts() {
  const [items, setItems] = useState<BankAccount[] | null>(null);
  // null = form closed, 'new' = adding, otherwise the account being edited.
  const [editing, setEditing] = useState<BankAccount | 'new' | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = () =>
    api<BankAccount[]>('/admin/bank-accounts')
      .then(setItems)
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const open = (target: BankAccount | 'new') => {
    setEditing(target);
    setError('');
    setNotice('');
    setForm(
      target === 'new'
        ? EMPTY
        : {
            bankName: target.bankName,
            accountName: target.accountName,
            accountNumber: target.accountNumber,
            branch: target.branch ?? '',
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
    try {
      const body = {
        bankName: form.bankName.trim(),
        accountName: form.accountName.trim(),
        accountNumber: form.accountNumber.trim(),
        branch: form.branch.trim(),
        isActive: form.isActive,
      };
      if (editing === 'new') await api('/admin/bank-accounts', 'POST', body);
      else await api(`/admin/bank-accounts/${editing.id}`, 'PATCH', body);
      setEditing(null);
      setNotice('บันทึกบัญชีธนาคารแล้ว');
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

  const toggle = (a: BankAccount) =>
    run(() => api(`/admin/bank-accounts/${a.id}`, 'PATCH', { isActive: !a.isActive }));

  /** Swaps an account with its neighbour: -1 moves it up, 1 moves it down. */
  const move = (index: number, step: -1 | 1) => {
    if (!items) return;
    const ids = items.map((a) => a.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    return run(() => api('/admin/bank-accounts/order', 'PATCH', { ids }));
  };

  const remove = (a: BankAccount) => {
    const history = a._count.payments
      ? ` ประวัติการโอน ${a._count.payments} รายการที่เข้าบัญชีนี้จะยังอยู่`
      : '';
    if (!window.confirm(`ลบบัญชี ${a.bankName} ${a.accountNumber} ใช่ไหม?${history}`)) return;
    if (editing !== 'new' && editing?.id === a.id) setEditing(null);
    return run(() => api(`/admin/bank-accounts/${a.id}`, 'DELETE'), 'ลบบัญชีธนาคารแล้ว');
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>บัญชีธนาคาร</h1>
          <div className="muted">
            บัญชีรับโอนเงินของร้าน ลูกค้าเห็นเฉพาะบัญชีที่ "กำลังแสดง" ตามลำดับในตาราง
          </div>
        </div>
        {!editing && (
          <button type="button" className="btn primary" onClick={() => open('new')}>
            + เพิ่มบัญชี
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
          <h2>{editing === 'new' ? 'เพิ่มบัญชีธนาคาร' : `แก้ไขบัญชี ${editing.bankName} ${editing.accountNumber}`}</h2>
          <label>
            ธนาคาร
            <input
              required
              maxLength={100}
              placeholder="เช่น ธนาคารกสิกรไทย"
              value={form.bankName}
              onChange={(e) => set('bankName', e.target.value)}
            />
          </label>
          <label>
            เลขที่บัญชี
            <input
              required
              maxLength={40}
              inputMode="numeric"
              placeholder="เช่น 123-4-56789-0"
              value={form.accountNumber}
              onChange={(e) => set('accountNumber', e.target.value)}
            />
          </label>
          <label>
            ชื่อบัญชี
            <input
              required
              maxLength={200}
              value={form.accountName}
              onChange={(e) => set('accountName', e.target.value)}
            />
          </label>
          <label>
            สาขา (ไม่ใส่ก็ได้)
            <input maxLength={100} value={form.branch} onChange={(e) => set('branch', e.target.value)} />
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

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>ลำดับ</th>
              <th>ธนาคาร</th>
              <th>เลขที่บัญชี</th>
              <th>ชื่อบัญชี</th>
              <th>สถานะ</th>
              <th>
                <span className="sr-only">จัดการ</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items?.map((a, index) => (
              <tr key={a.id}>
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
                      disabled={index === items.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </button>
                  </span>
                </td>
                <td>
                  <div className="strong">{a.bankName}</div>
                  {a.branch && <div className="muted small">สาขา {a.branch}</div>}
                </td>
                <td className="strong">{a.accountNumber}</td>
                <td>{a.accountName}</td>
                <td>
                  <span className={`badge ${a.isActive ? 'published' : 'draft'}`}>
                    {a.isActive ? 'กำลังแสดง' : 'ซ่อนอยู่'}
                  </span>
                </td>
                <td className="num">
                  <span className="actions end">
                    <button type="button" className="btn small" onClick={() => toggle(a)}>
                      {a.isActive ? 'ซ่อน' : 'แสดง'}
                    </button>
                    <button type="button" className="btn small" onClick={() => open(a)}>
                      แก้ไข
                    </button>
                    <button type="button" className="btn small danger" onClick={() => remove(a)}>
                      ลบ
                    </button>
                  </span>
                </td>
              </tr>
            ))}
            {items && items.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  ยังไม่มีบัญชีธนาคาร ลูกค้าจะยังแจ้งชำระเงินจากหน้าร้านไม่ได้จนกว่าจะเพิ่มบัญชี
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
