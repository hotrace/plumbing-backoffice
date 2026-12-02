const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
const TOKEN_KEY = 'plumbing.backoffice.token';

export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'PRICE_ON_REQUEST';
export type QuoteStatus =
  | 'NEW'
  | 'IN_PROGRESS'
  | 'QUOTED'
  | 'ORDERED'
  | 'SHIPPED'
  | 'CLOSED'
  | 'CANCELLED';

/** Window event fired when quote requests arrive or change, so the menu badge and the list stay in step. */
export const QUOTES_CHANGED = 'plumbing:quotes-changed';

export interface User {
  id: number;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}
export interface Brand {
  id: number;
  slug: string;
  name: string;
  nameTh: string | null;
  manufacturer: string | null;
  _count?: { products: number };
}
export interface Category {
  id: number;
  slug: string;
  nameTh: string;
  nameEn: string | null;
  sortOrder: number;
  parentId: number | null;
  _count?: { products: number };
}
export interface PriceList {
  id: number;
  name: string;
  effectiveFrom: string;
  vatIncluded: boolean;
  sourceFile: string | null;
  note: string | null;
  _count?: { variants: number };
}
export interface Variant {
  id: number;
  sku: string;
  supplierCode: string | null;
  sizeLabel: string;
  attributes: Record<string, unknown>;
  listPrice: number | null;
  sellPrice: number | null;
  laborPrice: number | null;
  /** Set when this size is sold in a different unit from the product. */
  unit: string | null;
  priceSource: string | null;
  priceListId: number | null;
  priceList?: PriceList | null;
  isActive: boolean;
  sortOrder: number;
}
export interface PriceListVariant {
  id: number;
  sku: string;
  supplierCode: string | null;
  sizeLabel: string;
  listPrice: number | null;
  sellPrice: number | null;
  laborPrice: number | null;
  unit: string | null;
  isActive: boolean;
  product: { id: number; nameTh: string; unit: string; status: ProductStatus };
}
export interface ProductRow {
  id: number;
  slug: string;
  nameTh: string;
  nameEn: string | null;
  unit: string;
  status: ProductStatus;
  category: { id: number; nameTh: string };
  variantCount: number;
  priceFrom: number | null;
  priceTo: number | null;
}
export interface Product {
  id: number;
  slug: string;
  nameTh: string;
  nameEn: string | null;
  description: string | null;
  unit: string;
  status: ProductStatus;
  specs: Record<string, unknown>;
  categoryId: number;
  variants: Variant[];
  media: Media[];
}
export interface Media {
  id: number;
  kind: 'IMAGE' | 'DOCUMENT';
  url: string;
  label: string | null;
  sortOrder: number;
}
export interface PriceHistoryRow {
  id: number;
  oldPrice: number | null;
  newPrice: number | null;
  reason: string | null;
  changedAt: string;
  variant: { sku: string; sizeLabel: string };
  changedBy: { name: string } | null;
}
export interface Banner {
  id: number;
  imageUrl: string;
  title: string;
  linkUrl: string | null;
  sortOrder: number;
  isActive: boolean;
}
export type PostKind = 'NEWS' | 'PROMOTION';
export interface Post {
  id: number;
  kind: PostKind;
  title: string;
  body: string;
  imageUrl: string | null;
  isPublished: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
}
export interface Customer {
  id: number;
  email: string;
  name: string;
  phone: string;
  company: string | null;
  address: string | null;
  isActive: boolean;
  createdAt: string;
  _count: { quotes: number };
}
export interface Quote {
  id: number;
  /** Set when a signed-in member sent the request. */
  customer: { id: number; name: string; email: string } | null;
  customerName: string;
  phone: string;
  email: string | null;
  note: string | null;
  status: QuoteStatus;
  staffNote: string | null;
  /** Amount to transfer, VAT included, fixed when the request was sent; null when an item had no price. */
  payAmount: number | null;
  createdAt: string;
  updatedAt: string;
  payments: Array<{ id: number; amount: number; paidAt: string; status: PaymentStatus }>;
  items: Array<{
    id: number;
    quantity: number;
    variant: {
      sku: string;
      sizeLabel: string;
      sellPrice: number | null;
      laborPrice: number | null;
      unit: string | null;
      product: { nameTh: string; unit: string };
    };
  }>;
}
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  PENDING: 'รอตรวจสอบ',
  APPROVED: 'อนุมัติแล้ว',
  REJECTED: 'ไม่อนุมัติ',
};
export interface BankAccount {
  id: number;
  bankName: string;
  accountName: string;
  accountNumber: string;
  branch: string | null;
  sortOrder: number;
  isActive: boolean;
  _count: { payments: number };
}
/** A transfer a customer reported by sending a slip. */
export interface Payment {
  id: number;
  quoteId: number;
  /** The receiving account as it read when the slip was sent. */
  bankLabel: string;
  amount: number;
  paidAt: string;
  status: PaymentStatus;
  rejectReason: string | null;
  reviewedBy: { name: string } | null;
  reviewedAt: string | null;
  createdAt: string;
  quote: { id: number; customerName: string; phone: string; payAmount: number | null; status: QuoteStatus };
}
export interface Page<T> {
  total: number;
  page: number;
  pageSize: number;
  items: T[];
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string | null) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

/** Called when the API rejects the token, so the app can return to the login page. */
let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn;
};

/** Sends JSON, or a file upload when `body` is a FormData. */
export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getToken();
  const isForm = body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        // For uploads the browser sets the multipart Content-Type itself.
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบว่า backend เปิดอยู่');
  }
  if (res.status === 401 && path !== '/auth/login') {
    setToken(null);
    onUnauthorized();
    throw new Error('หมดเวลาเข้าใช้งาน กรุณาเข้าสู่ระบบใหม่');
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 413) throw new Error('ไฟล์ใหญ่เกินไป (สูงสุด 5 MB ต่อรูป)');
    const msg = data?.message;
    throw new Error(Array.isArray(msg) ? msg.join(', ') : (msg ?? `เกิดข้อผิดพลาด (${res.status})`));
  }
  return data as T;
}

/** Loads a staff-only file (a payment slip) and returns an address an <img> can show. Revoke it when done. */
export async function apiFile(path: string): Promise<string> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(BASE + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new Error('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบว่า backend เปิดอยู่');
  }
  if (res.status === 401) {
    setToken(null);
    onUnauthorized();
    throw new Error('หมดเวลาเข้าใช้งาน กรุณาเข้าสู่ระบบใหม่');
  }
  if (!res.ok) throw new Error(res.status === 404 ? 'ไม่พบไฟล์สลิป' : `เกิดข้อผิดพลาด (${res.status})`);
  return URL.createObjectURL(await res.blob());
}

export const baht =(n: number | null | undefined) =>
  n == null ? '–' : n.toLocaleString('th-TH', { maximumFractionDigits: 2 });

export const thaiDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

export const thaiDateTime = (iso: string) =>
  new Date(iso).toLocaleString('th-TH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const STATUS_LABEL: Record<ProductStatus, string> = {
  PUBLISHED: 'เปิดขาย',
  PRICE_ON_REQUEST: 'สอบถามราคา',
  DRAFT: 'ร่าง',
};
