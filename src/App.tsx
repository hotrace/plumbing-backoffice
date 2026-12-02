import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, getToken, setToken, setUnauthorizedHandler, User } from './api';
import BankAccounts from './pages/BankAccounts';
import Banners from './pages/Banners';
import Payments from './pages/Payments';
import Customers from './pages/Customers';
import Login from './pages/Login';
import Posts from './pages/Posts';
import PriceLists from './pages/PriceLists';
import ProductEdit from './pages/ProductEdit';
import Products from './pages/Products';
import Quotes from './pages/Quotes';
import { Categories } from './pages/Taxonomy';
import { useQuoteAlerts } from './useQuoteAlerts';

const MENU = [
  { to: '/products', label: 'สินค้า' },
  { to: '/price-lists', label: 'ใบราคา' },
  { to: '/categories', label: 'หมวดหมู่' },
  { to: '/quotes', label: 'ใบขอราคาจากลูกค้า' },
  { to: '/payments', label: 'ประวัติการโอนเงิน' },
  { to: '/bank-accounts', label: 'บัญชีธนาคาร' },
  { to: '/customers', label: 'สมาชิก' },
  { to: '/posts', label: 'ข่าวสารและโปรโมชั่น' },
  { to: '/banners', label: 'แบนเนอร์หน้าแรก' },
];

/** Everything behind the login. Mounted only for signed-in staff so the quote check can run. */
function Shell({ user, logout }: { user: User; logout: () => void }) {
  const navigate = useNavigate();
  const { newCount, pendingPayments, alert, dismiss } = useQuoteAlerts();

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="เมนู Backoffice">
        <div className="brand">
          ระบบขายท่อน้ำ<span>Backoffice</span>
        </div>
        {MENU.map((m) => (
          <NavLink key={m.to} to={m.to} className={({ isActive }) => (isActive ? 'active' : '')}>
            {m.label}
            {m.to === '/quotes' && newCount > 0 && (
              <span className="count" aria-label={`ใหม่ ${newCount} รายการ`}>
                {newCount}
              </span>
            )}
            {m.to === '/payments' && pendingPayments > 0 && (
              <span className="count" aria-label={`รอตรวจสอบ ${pendingPayments} รายการ`}>
                {pendingPayments}
              </span>
            )}
          </NavLink>
        ))}
        <div className="sidebar-foot">
          <div>{user.name}</div>
          <div className="muted-on-dark">{user.email}</div>
          <button type="button" className="btn ghost-on-dark" onClick={logout}>
            ออกจากระบบ
          </button>
        </div>
      </nav>
      <main className="content">
        {alert && (
          <div className="alert notify" role="alert">
            <span>
              {alert.count > 1
                ? `มีใบขอราคาใหม่ ${alert.count} รายการ ล่าสุด #${alert.id}`
                : `มีใบขอราคาใหม่ #${alert.id}`}
              {alert.customer ? ` จาก ${alert.customer}` : ''}
            </span>
            <span className="actions">
              <button
                type="button"
                className="btn small primary"
                onClick={() => {
                  dismiss();
                  navigate('/quotes');
                }}
              >
                เปิดดู
              </button>
              <button type="button" className="btn small" onClick={dismiss}>
                ปิด
              </button>
            </span>
          </div>
        )}
        <Routes>
          <Route path="/" element={<Navigate to="/products" replace />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/new" element={<ProductEdit />} />
          <Route path="/products/:id" element={<ProductEdit />} />
          <Route path="/price-lists" element={<PriceLists />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/quotes" element={<Quotes />} />
          <Route path="/payments" element={<Payments />} />
          <Route path="/bank-accounts" element={<BankAccounts />} />
          <Route path="/customers" element={<Customers />} />
          <Route path="/posts" element={<Posts />} />
          <Route path="/banners" element={<Banners />} />
          <Route path="*" element={<Navigate to="/products" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(!!getToken());

  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    if (!getToken()) return;
    api<User>('/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) return <div className="center-screen">กำลังโหลด…</div>;
  if (!user) return <Login onLogin={setUser} />;

  const logout = () => {
    setToken(null);
    setUser(null);
    navigate('/');
  };

  return <Shell user={user} logout={logout} />;
}
