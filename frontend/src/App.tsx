// src/App.tsx

import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate, Outlet } from 'react-router-dom';
import { AppProvider } from './contexts/AppContext';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Header from './components/Header';
import Footer from './components/Footer';
import { BottomNav } from './components/BottomNav';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// ✅ NEW: Utility for FB/IG in-app browser detection & redirect
import { isFacebookOrInstagramInAppBrowser, openInExternalBrowser } from './utils/inAppBrowser';

// ✅ PWA Install Prompt
import InstallPrompt from './components/InstallPrompt';

// Home is eager (landing page); every other page is split into its own chunk
import HomePage from './pages/HomePage';

const ProductPage = lazy(() => import('./pages/ProductPage'));
const CartPage = lazy(() => import('./pages/CartPage'));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const PasswordRecoveryPage = lazy(() => import('./pages/PasswordRecoveryPage'));
const MenuPage = lazy(() => import('./pages/MenuPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const MyOrders = lazy(() => import('./pages/MyOrders'));
const OrderDetails = lazy(() => import('./pages/OrderDetails'));
const CompleteProfile = lazy(() => import('./pages/CompleteProfile'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const CustomOrders = lazy(() => import('./pages/CustomOrders'));
const MyCustomOrders = lazy(() => import('./pages/MyCustomOrders'));

// Admin Pages
const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
const ProductsManagement = lazy(() => import('./pages/admin/ProductsManagement'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const CustomersManagement = lazy(() => import('./pages/admin/CustomersManagement'));
const DiscountCodesManagement = lazy(() => import('./pages/admin/DiscountCodesManagement'));
const ShippingManagement = lazy(() => import('./pages/admin/ShippingManagement'));
const OrderNotifications = lazy(() => import('./pages/admin/OrderNotifications'));
const CustomOrderNotifications = lazy(() => import('./pages/admin/CustomOrderNotifications'));
const CakeConfigurationManagement = lazy(() => import('./pages/admin/CakeConfigurationManagement'));

// Warm up the most visited pages once the browser is idle
function prefetchCommonPages() {
  const run = () => {
    import('./pages/MenuPage');
    import('./pages/ProductPage');
    import('./pages/CartPage');
  };
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
  if (idle) idle(run);
  else setTimeout(run, 2000);
}

function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="page-loader-ring" aria-hidden="true" />
      <span className="sr-only">جاري التحميل…</span>
    </div>
  );
}

// ===== Bottom Nav Helper =====
function useNavPageId() {
  const { pathname } = useLocation();

  return useMemo(() => {
    if (pathname === '/' || pathname.startsWith('/product')) return 'home';
    if (pathname.startsWith('/menu')) return 'menu';
    if (pathname.startsWith('/custom')) return 'custom';
    if (pathname.startsWith('/cart') || pathname.startsWith('/checkout')) return 'cart';
    return 'home';
  }, [pathname]);
}

// ===== Public Layout =====
function PublicLayout() {
  const navigate = useNavigate();
  const currentPage = useNavPageId();

  const handleNavigate = (page: string) => {
    switch (page) {
      case 'home':
        navigate('/');
        break;
      case 'menu':
        navigate('/menu');
        break;
      case 'custom':
        navigate('/custom');
        break;
      case 'cart':
        navigate('/cart');
        break;
      default:
        navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col w-full overflow-x-hidden" dir="rtl">
      <Header />
      <main className="flex-grow">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <BottomNav currentPage={currentPage} onNavigate={handleNavigate} />
    </div>
  );
}

// ===== Admin Layout =====
function AdminLayout() {
  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
    </div>
  );
}

// Start every page at the top when the route changes
function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, search]);
  return null;
}

function AppContent() {
  // ✅ Show a non-blocking banner for FB/IG in-app browser users
  const [showInAppBanner, setShowInAppBanner] = useState(false);

  useEffect(() => {
    if (isFacebookOrInstagramInAppBrowser()) {
      setShowInAppBanner(true);
    }
    prefetchCommonPages();
  }, []);

  return (
    <Router>
      <ScrollToTop />
      {/* ✅ Non-blocking banner for FB/IG in-app browser */}
      {showInAppBanner && (
        <div
          className="fixed top-0 left-0 right-0 z-[9999] bg-amber-500 text-white text-center text-sm py-2 px-4 flex items-center justify-center gap-2"
          dir="rtl"
        >
          <span>⚠️ للحصول على تجربة أفضل، افتح الموقع في المتصفح</span>
          <button
            onClick={() => {
              openInExternalBrowser();
            }}
            className="bg-white text-amber-600 px-3 py-0.5 rounded-full text-xs font-bold hover:bg-amber-50 transition-colors"
          >
            فتح
          </button>
          <button
            onClick={() => setShowInAppBanner(false)}
            className="text-white/80 hover:text-white text-lg leading-none ml-1"
            aria-label="إغلاق"
          >
            ×
          </button>
        </div>
      )}

      {/* ✅ PWA Install Prompt */}
      <InstallPrompt />

      <div className="min-h-screen bg-gray-50 flex flex-col w-full overflow-x-hidden" dir="rtl">
        <Routes>
          {/* ===== Admin Routes (Protected) ===== */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="orders" replace />} />
            <Route
              path="*"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminPage />
                </ProtectedRoute>
              }
            >
              <Route path="notifications" element={<OrderNotifications />} />
              <Route path="custom-notifications" element={<CustomOrderNotifications />} />
              <Route path="products" element={<ProductsManagement />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="customers" element={<CustomersManagement />} />
              <Route path="discounts" element={<DiscountCodesManagement />} />
              <Route path="shipping" element={<ShippingManagement />} />
              <Route
                path="custom-orders-management"
                element={<Navigate to="/admin/orders#custom-orders" replace />}
              />
              <Route
                path="cake-configuration"
                element={<CakeConfigurationManagement />}
              />
            </Route>
          </Route>

          {/* ===== Public Routes ===== */}
          <Route path="/" element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="menu" element={<MenuPage />} />
            {/* Instant cakes and breakfast boxes are hidden for now; old links go to the menu.
                Pages stay in src/pages (InstantPage, BreakfastBoxesPage) to restore later. */}
            <Route path="instant" element={<Navigate to="/menu" replace />} />
            <Route path="breakfast" element={<Navigate to="/menu" replace />} />
            <Route path="product/:id" element={<ProductPage />} />
            <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<PasswordRecoveryPage />} />
          <Route path="reset-password" element={<PasswordRecoveryPage />} />

            {/* Customer Routes - No login required (login is hidden from customers) */}
            <Route path="custom" element={<CustomOrders />} />
            <Route path="complete-profile" element={<CompleteProfile />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="my-orders" element={<MyOrders />} />
            <Route path="my-custom-orders" element={<MyCustomOrders />} />
            <Route path="order/:id" element={<OrderDetails />} />

            {/* Fallback */}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>

        <ToastContainer position="top-center" rtl autoClose={3000} newestOnTop theme="light" />
      </div>
    </Router>
  );
}

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </AuthProvider>
  );
};

export default App;
