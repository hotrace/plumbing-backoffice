const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';
const TOKEN_KEY = 'plumbing.backoffice.token';

export type ProductStatus = 'DRAFT' | 'PUBLISHED' | 'PRICE_ON_REQUEST';
export type QuoteStatus = 'NEW' | 'IN_PROGRESS' | 'QUOTED' | 'CLOSED';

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
  brand?: { name: string } | null;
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
  priceListId: number | null;
  priceList?: PriceList | null;
  isActive: boolean;
  sortOrder: number;
}
export interface ProductRow {
  id: number;
  slug: string;
  nameTh: string;
  nameEn: string | null;
  unit: string;
  status: ProductStatus;
  brand: { id: number; name: string };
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
  brandId: number;
  categoryId: number;
  variants: Variant[];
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
export interface Quote {
  id: number;
  customerName: string;
  phone: string;
  email: string | null;
  note: string | null;
  status: QuoteStatus;
  createdAt: string;
  items: Array<{
    id: number;
    quantity: number;
    variant: {
      sku: string;
      sizeLabel: string;
      sellPrice: number | null;
      product: { nameTh: string; unit: string };
    };
  }>;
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

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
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
    const msg = data?.message;
    throw new Error(Array.isArray(msg) ? msg.join(', ') : (msg ?? `เกิดข้อผิดพลาด (${res.status})`));
  }
  return data as T;
}

export const baht = (n: number | null | undefined) =>
  n == null ? '–' : n.toLocaleString('th-TH', { maximumFractionDigits: 2 });

export const thaiDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });

export const STATUS_LABEL: Record<ProductStatus, string> = {
  PUBLISHED: 'เปิดขาย',
  PRICE_ON_REQUEST: 'สอบถามราคา',
  DRAFT: 'ร่าง',
};
