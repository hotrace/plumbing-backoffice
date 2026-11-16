import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, getToken, setToken, setUnauthorizedHandler, User } from './api';
import Login from './pages/Login';
import PriceLists from './pages/PriceLists';
import ProductEdit from './pages/ProductEdit';
import Products from './pages/Products';
import Quotes from './pages/Quotes';
import { Brands, Categories } from './pages/Taxonomy';

const MENU = [
  { to: '/products', label: 'สินค้า' },
  { to: '/price-lists', label: 'ใบราคา' },
  { to: '/categories', label: 'หมวดหมู่' },
  { to: '/brands', label: 'แบรนด์' },
  { to: '/quotes', label: 'ใบขอราคาจากลูกค้า' },
];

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

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="เมนู Backoffice">
        <div className="brand">
          ระบบขายท่อน้ำ<span>Backoffice</span>
        </div>
        {MENU.map((m) => (
          <NavLink key={m.to} to={m.to} className={({ isActive }) => (isActive ? 'active' : '')}>
            {m.label}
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
        <Routes>
          <Route path="/" element={<Navigate to="/products" replace />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/new" element={<ProductEdit />} />
          <Route path="/products/:id" element={<ProductEdit />} />
          <Route path="/price-lists" element={<PriceLists />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/brands" element={<Brands />} />
          <Route path="/quotes" element={<Quotes />} />
          <Route path="*" element={<Navigate to="/products" replace />} />
        </Routes>
      </main>
    </div>
  );
}
