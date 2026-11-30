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
        <nav aria-label="التنقل السريع" className="fixed inset-x-0 bottom-0 z-50 border-t border-[#eadddf] bg-[#fffaf7] md:hidden" style={{ paddingBottom: 'max(0.25rem, env(safe-area-inset-bottom))' }}>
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
                                className={`relative flex min-h-11 min-w-0 flex-col items-center justify-center rounded-xl px-0.5 py-1 transition-colors ${isActive
                                    ? 'bg-[#efe1f2] font-bold text-[#522365]'
                                    : 'text-[#54395e] hover:bg-[#f5eaf6]'
                                    }`}
                            >
                                <div className="relative mb-1">
                                    <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
                                    {item.id === 'cart' && itemCount > 0 && (
                                        <span className="absolute -top-2 -right-2 bg-purple-600 text-white text-[10px] font-bold rounded-full w-4 h-4 md:w-5 md:h-5 flex items-center justify-center">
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
