import { CakeSlice } from 'lucide-react';
import { getImageUrl } from '../utils/imageUtils';
import type { Product } from '../types';

const apiUrl = import.meta.env.VITE_API_BASE_URL || window.location.origin;
const formatPrice = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 });

interface ProductCardProps {
  product: Product;
  onViewProduct: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export default function ProductCard({ product, onViewProduct }: ProductCardProps) {
  const mainImage = product.images.find(image => image.isMain) || product.images[0];
  const photoUrl = getImageUrl(mainImage?.imagePath, apiUrl);
  const originalPrice = product.originalPrice ?? 0;
  const discount = originalPrice > product.price
    ? Math.round((1 - product.price / originalPrice) * 100)
    : 0;

  return (
    <article className="group relative flex h-full min-w-0 flex-col rounded-2xl border border-[#e7dbe9] bg-white p-2 text-start shadow-sm transition-colors hover:border-[#a77bb4] focus-within:border-[#a77bb4] sm:p-3">
      <div className="relative grid aspect-square place-items-center overflow-hidden rounded-xl bg-[#f4e8f6]">
        <CakeSlice size={34} strokeWidth={1.4} className="text-[#7c518d]" aria-hidden="true" />
        {photoUrl && (
          <img
            key={photoUrl}
            src={photoUrl}
            alt={product.name}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            decoding="async"
            onError={event => { event.currentTarget.hidden = true; }}
          />
        )}
        {discount > 0 && (
          <span className="absolute end-2 top-2 rounded-lg bg-[#ffd199] px-2.5 py-1 text-sm font-bold text-[#382040]">
            خصم {formatPrice.format(discount)}٪
          </span>
        )}
        {!product.inStock && (
          <span className="absolute bottom-2 start-2 rounded-lg bg-[#382040] px-2.5 py-1 text-sm font-bold text-white">
            غير متوفر حالياً
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-2 pt-3 sm:px-2.5">
        {product.code && <p className="mb-1 break-words text-xs font-semibold text-[#725d7a]"><bdi>{product.code}</bdi></p>}
        <h3 className="line-clamp-2 break-words text-base font-bold leading-snug text-[#30163e] sm:text-lg">{product.name}</h3>
        {product.description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#6d5476]">{product.description}</p>}
        {product.sizes.length > 0 && (
          <p className="mt-2 line-clamp-1 text-sm text-[#6d5476]">الأحجام: {product.sizes.slice(0, 3).join('، ')}{product.sizes.length > 3 && '…'}</p>
        )}
        {product.colors.length > 0 && (
          <p className="mt-1 line-clamp-1 text-sm text-[#6d5476]">النكهات: {product.colors.slice(0, 3).join('، ')}{product.colors.length > 3 && '…'}</p>
        )}
        <div className="mt-auto pt-3">
          <div className="flex flex-wrap items-baseline gap-x-2 text-[#522365]">
            <span className="text-lg font-extrabold sm:text-xl">{formatPrice.format(product.price)} <span className="text-sm">جنيه</span></span>
            {discount > 0 && <del className="text-sm text-[#725d7a]">{formatPrice.format(originalPrice)}</del>}
          </div>
          <button
            type="button"
            aria-label={`عرض تفاصيل ${product.name}`}
            className="mt-2 min-h-11 w-full rounded-lg bg-[#f1e5f5] px-2 text-sm font-bold text-[#522365] transition-colors after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#633275] group-hover:bg-[#e8d4ef]"
            onClick={() => onViewProduct(product)}
          >
            عرض التفاصيل
          </button>
        </div>
      </div>
    </article>
  );
}

