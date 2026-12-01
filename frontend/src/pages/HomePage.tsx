import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Cake, CakeSlice, Coffee, Heart, MapPin, ShoppingBag, Sparkles, Truck, Zap } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import ProductCard from '../components/ProductCard';
import RamadanCountdown from '../components/RamadanCountdown';
import type { Product } from '../types';
import './home.css';

const departments = [
  { to: '/menu', label: 'المنيو', description: 'كل التورت والحلويات', icon: CakeSlice },
  { to: '/custom', label: 'تورتة مخصصة', description: 'اختار الحجم والنكهة والتصميم', icon: Cake },
  { to: '/instant', label: 'المتاح فوري', description: 'تورت جاهزة للطلب', icon: Zap },
  { to: '/breakfast', label: 'بوكسات الفطار', description: 'اختيارات للفطار والمشاركة', icon: Coffee },
];

const highlights = [
  { icon: Sparkles, label: 'بتتعمل طازة يومياً' },
  { icon: Truck, label: 'توصيل لباب البيت' },
  { icon: Heart, label: 'تصميم على ذوقك' },
];

const apiUrl = import.meta.env.VITE_API_BASE_URL || window.location.origin;

export default function HomePage() {
  const { dispatch } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchProducts() {
      try {
        const response = await fetch(`${apiUrl}/api/products?pageNumber=1&pageSize=10`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Product request returned ${response.status}`);

        const data: { items: Product[] } = await response.json();
        if (!Array.isArray(data.items)) throw new Error('Expected a list of products');
        setProducts(data.items.map(product => ({
          ...product,
          images: Array.isArray(product.images) ? product.images : [],
          sizes: Array.isArray(product.sizes) ? product.sizes : [],
          colors: Array.isArray(product.colors) ? product.colors : [],
          inStock: product.isAvailable ?? true,
          isOffer: (product.originalPrice ?? 0) > product.price,
        })));
        setStatus('ready');
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Could not load home products', error);
        setStatus('error');
      }
    }

    fetchProducts();
    return () => controller.abort();
  }, [attempt]);

  const scrollY = (location.state as { fromHome?: { scrollY: number } } | null)?.fromHome?.scrollY;

  useEffect(() => {
    if (scrollY === undefined) {
      window.scrollTo(0, 0);
    }
  }, [location.key, scrollY]);

  useEffect(() => {
    if (scrollY !== undefined && status === 'ready') {
      window.scrollTo(0, scrollY);
    }
  }, [scrollY, status]);

  function viewProduct(product: Product) {
    navigate(`/product/${product.id}`, {
      state: { product, fromHome: { scrollY: window.scrollY } },
    });
  }

  function addToCart(product: Product) {
    if (!product.inStock) return;
    if (product.sizes.length || product.colors.length) {
      viewProduct(product);
      return;
    }
    dispatch({
      type: 'ADD_TO_CART',
      payload: {
        id: `quick-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
        product,
        quantity: 1,
        size: '',
        color: '',
      },
    });
  }

  return (
    <div className="cake-home">
      <section className="cake-hero" aria-labelledby="home-title">
        <span className="cake-hero-glow cake-hero-glow-a" aria-hidden="true" />
        <span className="cake-hero-glow cake-hero-glow-b" aria-hidden="true" />
        <div className="cake-shell cake-hero-layout">
          <div className="cake-intro cake-reveal">
            <p className="cake-location"><MapPin size={18} aria-hidden="true" /> حلويات وتورت من إسكندرية</p>
            <h1 id="home-title">لكل فرحة<br /><span>تورتة.</span></h1>
            <p className="cake-intro-copy">اختار من منيو برنس كيك، أو صمّم تورتتك للمناسبة اللي بتستناها.</p>
            <div className="cake-hero-actions">
              <Link to="/menu" className="cake-button cake-button-gold">
                تصفّح المنيو <ArrowLeft size={18} aria-hidden="true" className="cake-button-arrow" />
              </Link>
              <Link to="/custom" className="cake-button cake-button-outline">اطلب تورتة مخصصة</Link>
            </div>
            <p className="cake-guest"><ShoppingBag size={17} aria-hidden="true" /> تقدر تطلب من غير تسجيل حساب</p>
            <ul className="cake-highlights">
              {highlights.map(({ icon: Icon, label }) => (
                <li key={label}><Icon size={16} aria-hidden="true" /> {label}</li>
              ))}
            </ul>
            <RamadanCountdown />
          </div>
          <figure className="cake-hero-photo cake-reveal cake-reveal-late">
            <img
              src="/الصورة_الرئسية_.jpeg"
              alt="تورتة برنس كيك المغطاة بالفراولة"
              width={960}
              height={1280}
              fetchPriority="high"
              decoding="async"
            />
            <figcaption className="cake-hero-badge">
              <span aria-hidden="true">👑</span>
              <span><strong>برنس الكيك</strong> في مصر</span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="cake-shell cake-departments" aria-labelledby="departments-title">
        <p className="cake-eyebrow">أقسامنا</p>
        <h2 id="departments-title">اختار اللي يناسبك</h2>
        <div className="cake-department-grid">
          {departments.map(({ to, label, description, icon: Icon }) => (
            <Link key={to} to={to} className="cake-department">
              <span className="cake-department-icon"><Icon size={23} strokeWidth={1.8} aria-hidden="true" /></span>
              <span className="cake-department-text">
                <strong>{label}</strong>
                <span className="cake-department-description">{description}</span>
              </span>
              <ArrowLeft size={18} className="cake-department-arrow" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="cake-catalog" aria-labelledby="catalog-title">
        <div className="cake-shell">
          <div className="cake-catalog-heading">
            <div>
              <p className="cake-eyebrow">الأكثر طلباً</p>
              <h2 id="catalog-title">من منيو برنس كيك</h2>
            </div>
            <Link to="/menu" className="cake-button cake-button-purple">عرض المنيو بالكامل</Link>
          </div>
          {status === 'loading' && (
            <div className="cake-product-grid" role="status" aria-label="بنحمّل المنتجات">
              {Array.from({ length: 8 }, (_, index) => (
                <div key={index} className="cake-skeleton" aria-hidden="true">
                  <span className="cake-skeleton-photo" />
                  <span className="cake-skeleton-line" />
                  <span className="cake-skeleton-line cake-skeleton-line-short" />
                </div>
              ))}
            </div>
          )}
          {status === 'error' && (
            <div className="cake-catalog-state" role="alert">
              <p>المنتجات ما ظهرتش دلوقتي. جرّب مرة تانية.</p>
              <button type="button" className="cake-button cake-button-purple" onClick={() => {
                setStatus('loading');
                setAttempt(previous => previous + 1);
              }}>إعادة المحاولة</button>
            </div>
          )}
          {status === 'ready' && (products.length ? (
            <div className="cake-product-grid">
              {products.map(product => (
                <ProductCard key={product.id} product={product} onViewProduct={viewProduct} onAddToCart={addToCart} />
              ))}
            </div>
          ) : (
            <div className="cake-catalog-state">المنيو بيتحدّث. تقدر تطلب تورتة بتصميمك من قسم الطلبات المخصصة.</div>
          ))}
        </div>
      </section>
    </div>
  );
}
