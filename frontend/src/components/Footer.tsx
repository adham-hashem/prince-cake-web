import React from 'react';
import { Instagram, Facebook, MessageCircle } from 'lucide-react';

const Footer: React.FC = () => {
  const currentYear = new Date().getFullYear();

  const defaultMessage =
    'مرحبًا، أود الاستفسار عن موقع برنس كيك والخدمات المتاحة، وهل يمكن تزويدي بالتفاصيل والأسعار؟';

  const openWhatsApp = (phone: string) => {
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(defaultMessage)}`;
    window.open(url, '_blank');
  };

  return (
    <footer className="relative overflow-hidden bg-[#291334] py-12 pb-28 text-[#f2e1f0] md:pb-12">
      <span className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[36rem] -translate-x-1/2 rounded-full bg-[#ffd199]/10 blur-3xl" aria-hidden="true" />
      <div className="container relative mx-auto px-4">
        {/* Logo and Brand */}
        <div className="flex flex-col items-center gap-6 mb-10">
          <div className="flex items-center gap-3">
            <img
              src="/logoooo.jpeg"
              alt="Prince Cake"
              loading="lazy"
              width={64}
              height={64}
              className="h-16 w-16 rounded-full border-2 border-[#ffd199]/70 object-cover shadow-lg"
            />
            <div className="text-start">
              <h3 className="text-xl font-extrabold text-[#fff7ee]">Prince Cake</h3>
              <p className="text-sm font-semibold text-[#ffd199]">برنس الكيك في مصر 👑</p>
            </div>
          </div>
          <p className="max-w-md text-center text-sm leading-relaxed text-[#d9c3dc]">
            تورت وحلويات بتتعمل بحب لكل مناسبة — اطلب من المنيو أو صمّم تورتتك بنفسك.
          </p>
        </div>

        {/* Social Media Links */}
        <div className="flex justify-center items-center gap-4 mb-8">
          <a
            href="https://www.instagram.com/princecake_eg?igsh=MXZ2NGc0amd1OXZuYQ=="
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 bg-gradient-to-br from-purple-500 to-pink-500 text-white rounded-full ring-1 ring-white/15 transition-transform duration-200 hover:-translate-y-1 hover:scale-105 shadow-lg"
            aria-label="Instagram"
          >
            <Instagram className="h-5 w-5" />
          </a>

          <a
            href="https://www.facebook.com/share/17rDjF4BAr/"
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 bg-blue-600 text-white rounded-full ring-1 ring-white/15 transition-transform duration-200 hover:-translate-y-1 hover:scale-105 shadow-lg"
            aria-label="Facebook"
          >
            <Facebook className="h-5 w-5" />
          </a>

          <a
            href="https://www.tiktok.com/@princecake.eg?_r=1&_t=ZS-92hiypmHKJI"
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 bg-gray-900 text-white rounded-full ring-1 ring-white/15 transition-transform duration-200 hover:-translate-y-1 hover:scale-105 shadow-lg"
            aria-label="TikTok"
          >
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
            </svg>
          </a>

          <button
            onClick={() => openWhatsApp('201271285135')}
            className="p-3 bg-green-500 text-white rounded-full ring-1 ring-white/15 transition-transform duration-200 hover:-translate-y-1 hover:scale-105 shadow-lg"
            aria-label="WhatsApp Prince Cake"
          >
            <MessageCircle className="h-5 w-5" />
          </button>
        </div>

        {/* Copyright */}
        <div className="border-t border-white/10 pt-6">
          <div className="text-center space-y-3">
            <p className="text-sm text-[#bfa6c4]">
              Contact the Development Team
            </p>

            {/* WhatsApp Icons for Adham's Team */}
            <div className="flex justify-center items-center gap-3">
              <button
                onClick={() => openWhatsApp('201013989517')}
                className="p-2 bg-green-500 text-white rounded-full ring-1 ring-white/15 transition-transform duration-200 hover:-translate-y-0.5 shadow-md"
                aria-label="WhatsApp +201013989517"
                title="+201013989517"
              >
                <MessageCircle className="h-4 w-4" />
              </button>

              <button
                onClick={() => openWhatsApp('201027548602')}
                className="p-2 bg-green-500 text-white rounded-full ring-1 ring-white/15 transition-transform duration-200 hover:-translate-y-0.5 shadow-md"
                aria-label="WhatsApp +201027548602"
                title="+201027548602"
              >
                <MessageCircle className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[#a98fae]">
              © {currentYear} Prince Cake. جميع الحقوق محفوظة 🎂
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
