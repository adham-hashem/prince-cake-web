import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import OrdersManagement from './OrdersManagement';
import CustomOrdersManagement from './CustomOrdersManagement';

export default function AdminOrdersPage() {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash === '#regular-orders' || hash === '#custom-orders') {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }
  }, [hash]);

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-purple-900">إدارة الطلبات</h1>
        <nav aria-label="أقسام الطلبات" className="flex flex-wrap gap-2 text-sm font-semibold">
          <a href="#regular-orders" className="rounded-lg bg-purple-100 px-3 py-2 text-purple-900 hover:bg-purple-200">الطلبات العادية</a>
          <a href="#custom-orders" className="rounded-lg bg-pink-100 px-3 py-2 text-purple-900 hover:bg-pink-200">الطلبات المخصصة</a>
        </nav>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section id="regular-orders" aria-label="الطلبات العادية" className="min-w-0 scroll-mt-24 rounded-2xl border border-purple-100 bg-purple-50/30 p-3 sm:p-4">
          <OrdersManagement />
        </section>
        <section id="custom-orders" aria-label="الطلبات المخصصة" className="min-w-0 scroll-mt-24 rounded-2xl border border-pink-100 bg-pink-50/30 p-3 sm:p-4">
          <CustomOrdersManagement />
        </section>
      </div>
    </div>
  );
}
