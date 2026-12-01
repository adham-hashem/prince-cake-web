import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  Menu as MenuIcon,
  X,
  LogOut,
  UserCircle,
  Settings,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useAuth } from '../contexts/AuthContext';
import { getImageUrl } from '../utils/imageUtils';

const apiUrl = ((import.meta.env.VITE_API_BASE_URL || window.location.origin));

const Header: React.FC = () => {
  const { state } = useApp();
  const { user, isAuthenticated, userRole, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchCode, setSearchCode] = useState('');
  const [searchResult, setSearchResult] = useState<any | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProfileDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearch = async () => {
    if (!searchCode.trim()) {
      setSearchResult(null);
      setSearchError(null);
      return;
    }

    try {
      setIsLoading(true);
      setSearchError(null);

      const token = localStorage.getItem('accessToken');
      const response = await fetch(
        `${apiUrl}/api/products/code/${searchCode.trim()}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );

      if (response.ok) {
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
          const product = await response.json();
          if (
            product.id &&
            product.name &&
            product.code &&
            product.price &&
            product.images?.[0]?.imagePath
          ) {
            setSearchResult(product);
          } else {
            setSearchError('البيانات المستلمة غير صالحة');
          }
        } else {
          throw new Error('Response is not JSON');
        }
      } else {
        const contentType = response.headers.get('content-type');
        let errorMessage = `خطأ في الخادم: ${response.status} ${response.statusText}`;
        if (contentType && contentType.includes('application/json')) {
          const errorData = await response.json().catch(() => ({}));
          errorMessage = errorData.message || errorMessage;
        } else if (response.status === 404) {
          errorMessage = 'لم يتم العثور على منتج بهذا الكود';
        }
        setSearchResult(null);
        setSearchError(errorMessage);
      }
    } catch {
      setSearchResult(null);
      setSearchError(
        'حدث خطأ أثناء البحث. تحقق من الاتصال بالإنترنت أو حاول مرة أخرى لاحقاً.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const cartItemsCount = state.cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const currentPage = location.pathname;

  // كلمات المنيو مثل الكود الأول
  const menuItems = [
    { path: '/', label: 'الرئيسية' },
    { path: '/menu', label: 'المنيو' },
    { path: '/instant', label: 'المتاح فوري' },
    { path: '/breakfast', label: 'بوكسات الفطار' },
    { path: '/my-orders', label: 'طلباتي' },
    { path: '/custom', label: 'تورت مقاسات خاصة' },
    { path: '/my-custom-orders', label: 'طلباتي الخاصة' },
    { path: '/cart', label: 'السلة' },
  ];

  const handleLogout = () => {
    logout();
    setIsProfileDropdownOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#eadddf]/80 bg-[#fffaf7]/85 shadow-[0_8px_24px_-20px_rgba(48,22,62,.35)] backdrop-blur-lg supports-[backdrop-filter]:bg-[#fffaf7]/75">
      <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-8">
        {/* الصف العلوي */}
        <div className="flex items-center justify-between gap-3">
          {/* اللوجو + الاسم */}
          <Link
            to="/"
            className="group flex shrink-0 items-center gap-2.5"
          >
            <img
              src="/logoooo.jpeg"
              alt=""
              width={44}
              height={44}
              className="h-11 w-11 rounded-xl object-cover ring-2 ring-[#ffd199]/60 transition-transform duration-300 group-hover:scale-105"
            />
            <span className="leading-tight">
              <span className="block text-lg font-extrabold text-[#30163e]">برنس كيك</span>
              <span className="hidden text-[11px] font-semibold text-[#a0663a] sm:block">برنس الكيك في مصر 👑</span>
            </span>
          </Link>

          {/* يمين: بحث + حساب + سلة + منيو موبايل */}
          <div className="flex items-center gap-3">
            {/* البحث ديسكتوب */}
            <div className="hidden md:flex items-center flex-1 max-w-md mx-4">
              <div className="flex w-full items-center gap-2 rounded-full border border-[#eadddf] bg-white px-4 py-2 transition-shadow focus-within:border-[#a77bb4] focus-within:shadow-[0_0_0_4px_rgba(124,81,141,.12)]">
                <input
                  type="text"
                  placeholder="ابحث بكود الكيك..."
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  aria-label="ابحث بكود الكيك"
                  className="min-w-0 flex-1 bg-transparent text-right outline-none"
                  dir="rtl"
                  disabled={isLoading}
                />
                <button
                  onClick={handleSearch}
                  className="text-[#7c518d] transition-colors hover:text-[#522365]"
                  disabled={isLoading}
                  aria-label="بحث"
                >
                  <Search size={20} />
                </button>
              </div>
            </div>

            {/* حساب المستخدم ديسكتوب */}
            <div className="hidden md:flex items-center space-x-reverse space-x-4">
              {isAuthenticated ? (
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() =>
                      setIsProfileDropdownOpen(!isProfileDropdownOpen)
                    }
                    className="flex items-center space-x-reverse space-x-2 text-gray-700 hover:text-pink-600 transition-colors p-2 rounded-lg hover:bg-gray-50"
                  >
                    <UserCircle size={24} />
                    <span className="text-sm font-medium">{user?.name}</span>
                  </button>

                  {isProfileDropdownOpen && (
                    <div className="absolute left-0 mt-2 w-56 bg-white rounded-lg shadow-xl border border-gray-200 py-2 z-50">
                      <div className="px-4 py-3 border-b border-gray-100">
                        <p className="text-sm font-semibold text-gray-800">
                          {user?.name}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {user?.email}
                        </p>
                      </div>

                      <Link
                        to="/profile"
                        onClick={() => setIsProfileDropdownOpen(false)}
                        className="flex items-center space-x-reverse space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <Settings size={18} />
                        <span className="text-sm">الملف الشخصي</span>
                      </Link>

                      {/* طلباتي تبقى هنا من غير ما تبان في المنيو الرئيسي */}
                      <Link
                        to="/my-orders"
                        onClick={() => setIsProfileDropdownOpen(false)}
                        className="flex items-center space-x-reverse space-x-3 px-4 py-3 text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        <ShoppingCart size={18} />
                        <span className="text-sm">طلباتي</span>
                      </Link>

                      {userRole === 'admin' && (
                        <Link
                          to="/admin"
                          onClick={() => setIsProfileDropdownOpen(false)}
                          className="flex items-center space-x-reverse space-x-3 px-4 py-3 text-blue-600 hover:bg-blue-50 transition-colors"
                        >
                          <Settings size={18} />
                          <span className="text-sm font-medium">
                            لوحة التحكم
                          </span>
                        </Link>
                      )}

                      <div className="border-t border-gray-100 mt-2">
                        <button
                          onClick={handleLogout}
                          className="flex items-center space-x-reverse space-x-3 px-4 py-3 text-red-600 hover:bg-red-50 transition-colors w-full"
                        >
                          <LogOut size={18} />
                          <span className="text-sm font-medium">
                            تسجيل الخروج
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* زر السلة */}
            <button
              onClick={() => navigate('/cart')}
              className="relative grid h-11 w-11 place-items-center rounded-full bg-[#f3e6f7] text-[#522365] transition-all hover:bg-[#522365] hover:text-white active:scale-95"
              aria-label="السلة"
            >
              <ShoppingCart className="h-5 w-5" />
              {cartItemsCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#c2407e] px-1 text-xs font-bold text-white ring-2 ring-[#fffaf7]">
                  {cartItemsCount}
                </span>
              )}
            </button>

            {/* منيو موبايل */}
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="grid h-11 w-11 place-items-center rounded-full text-[#522365] transition-colors hover:bg-[#f3e6f7] md:hidden"
              aria-label="القائمة"
              aria-expanded={isMenuOpen}
              aria-controls="store-mobile-menu"
            >
              {isMenuOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <MenuIcon className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>

        <nav aria-label="أقسام المتجر" className="mt-2 hidden flex-wrap items-center gap-1 border-t border-[#eadddf] pt-1.5 md:flex">
          {menuItems.map(item => (
            <Link
              key={item.path}
              to={item.path}
              aria-current={currentPage === item.path ? 'page' : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                currentPage === item.path
                  ? 'bg-[#522365] text-white shadow-sm'
                  : 'text-[#54395e] hover:bg-[#f3e6f7] hover:text-[#522365]'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* حالات البحث */}
        {isLoading && (
          <div className="mb-4 mt-3 p-4 bg-gray-50 rounded-lg border border-gray-100">
            <p className="text-gray-600 text-center">جارٍ البحث عن الكيك...</p>
          </div>
        )}

        {searchResult && !isLoading && (
          <div className="mb-4 mt-3 p-4 bg-pink-50 rounded-lg border border-pink-100">
            <div className="flex items-center space-x-reverse space-x-4">
              <img
                src={getImageUrl(searchResult.images?.[0]?.imagePath, apiUrl) || '/logoooo.jpeg'}
                alt={searchResult.name}
                className="w-16 h-16 object-cover rounded-lg"
              />
              <div className="flex-1">
                <h3 className="font-semibold text-gray-800">
                  {searchResult.name}
                </h3>
                <p className="text-sm text-gray-600">
                  كود الكيك: {searchResult.code}
                </p>
                <p className="text-pink-600 font-bold">
                  {searchResult.price} جنيه
                </p>
              </div>
              <button
                onClick={() => {
                  navigate(`/product/${searchResult.id}`, {
                    state: { product: searchResult },
                  });
                  setSearchResult(null);
                  setSearchCode('');
                }}
                className="bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700 transition-colors whitespace-nowrap"
              >
                عرض الكيك
              </button>
            </div>
          </div>
        )}

        {searchError && !isLoading && (
          <div className="mb-4 mt-3 p-4 bg-red-50 rounded-lg border border-red-100">
            <p className="text-red-600 text-center">{searchError}</p>
          </div>
        )}

        {/* منيو موبايل تحت الهيدر */}
        {isMenuOpen && (
          <div id="store-mobile-menu" className="mt-3 max-h-[70dvh] animate-fade-up overflow-y-auto border-t border-[#eadddf] pb-2 pt-4 md:hidden">
            {/* بحث موبايل */}
            <div className="mb-4">
              <div className="flex items-center gap-2 rounded-full border border-[#eadddf] bg-white px-4 py-2.5 focus-within:border-[#a77bb4]">
                <input
                  type="text"
                  placeholder="ابحث بكود الكيك..."
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="bg-transparent outline-none text-right flex-1"
                  dir="rtl"
                  disabled={isLoading}
                />
                <button
                  onClick={handleSearch}
                  className="text-gray-500 hover:text-pink-600"
                  disabled={isLoading}
                  aria-label="بحث"
                >
                  <Search size={20} />
                </button>
              </div>
            </div>

            {/* عناصر المنيو موبايل */}
            <nav className="space-y-2 mb-4">
              {menuItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMenuOpen(false)}
                  className={`block w-full rounded-xl px-4 py-2.5 text-right font-semibold transition-colors ${
                    currentPage === item.path
                      ? 'bg-[#efe1f2] text-[#522365]'
                      : 'text-[#54395e] hover:bg-[#f5eaf6]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            {/* حساب المستخدم موبايل */}
            {isAuthenticated ? (
              <div className="border-t pt-4 space-y-3">
                <div className="px-4 py-2 bg-gray-50 rounded-lg">
                  <p className="text-sm font-semibold text-gray-800">
                    {user?.name}
                  </p>
                  <p className="text-xs text-gray-500 truncate">
                    {user?.email}
                  </p>
                </div>

                <Link
                  to="/profile"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center space-x-reverse space-x-3 py-3 px-4 text-gray-700 hover:text-pink-600 font-medium transition-colors rounded-lg hover:bg-gray-50"
                >
                  <Settings size={18} />
                  <span>الملف الشخصي</span>
                </Link>

                {userRole === 'admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setIsMenuOpen(false)}
                    className="flex items-center space-x-reverse space-x-3 py-3 px-4 text-blue-600 hover:text-blue-700 font-medium transition-colors rounded-lg hover:bg-blue-50"
                  >
                    <Settings size={18} />
                    <span>لوحة التحكم</span>
                  </Link>
                )}

                <button
                  onClick={() => {
                    handleLogout();
                    setIsMenuOpen(false);
                  }}
                  className="flex items-center space-x-reverse space-x-3 w-full text-right py-3 px-4 text-red-600 hover:text-red-700 font-medium transition-colors rounded-lg hover:bg-red-50"
                >
                  <LogOut size={18} />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;
