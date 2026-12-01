import { Home, Menu, Zap, Coffee, Palette, ShoppingCart } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

interface BottomNavProps {
    currentPage: string;
    onNavigate: (page: string) => void;
}

export function BottomNav({ currentPage, onNavigate }: BottomNavProps) {
    const { getItemCount } = useApp();
    const itemCount = getItemCount();

    const navItems = [
        { id: 'home', label: 'الرئيسية', icon: Home },
        { id: 'menu', label: 'منيو', icon: Menu },
        { id: 'instant', label: 'فورية', icon: Zap },
        { id: 'breakfast', label: 'فطور', icon: Coffee },
        { id: 'custom', label: 'مخصص', icon: Palette },
        { id: 'cart', label: 'السلة', icon: ShoppingCart },
    ];

    return (
        <nav aria-label="التنقل السريع" className="fixed inset-x-0 bottom-0 z-50 border-t border-[#eadddf]/80 bg-[#fffaf7]/90 shadow-[0_-8px_24px_-16px_rgba(48,22,62,.25)] backdrop-blur-lg md:hidden" style={{ paddingBottom: 'max(0.25rem, env(safe-area-inset-bottom))' }}>
            <div className="w-full">
                <div className="grid grid-cols-6 gap-0 px-1 py-1.5">
                    {navItems.map((item) => {
                        const Icon = item.icon;
                        const isActive = currentPage === item.id;

                        return (
                            <button
                                key={item.id}
                                onClick={() => onNavigate(item.id)}
                                aria-current={isActive ? 'page' : undefined}
                                className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center rounded-xl px-0.5 py-1 transition-all duration-200 active:scale-95 ${isActive
                                    ? 'font-bold text-[#522365]'
                                    : 'text-[#6d5476] hover:text-[#522365]'
                                    }`}
                            >
                                {isActive && <span className="absolute inset-x-3 top-0 h-[3px] rounded-full bg-gradient-to-l from-[#7c518d] to-[#c98b3c]" aria-hidden="true" />}
                                <div className={`relative mb-1 grid h-7 w-10 place-items-center rounded-full transition-colors duration-200 ${isActive ? 'bg-[#efe1f2]' : ''}`}>
                                    <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
                                    {item.id === 'cart' && itemCount > 0 && (
                                        <span className="absolute -top-1.5 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c2407e] px-1 text-[10px] font-bold text-white ring-2 ring-[#fffaf7]">
                                            {itemCount}
                                        </span>
                                    )}
                                </div>
                                <span
                                    className="text-center text-xs leading-tight"
                                >
                                    {item.label}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </nav>
    );
}
