import {
  ArrowLeftRight,
  Banknote,
  BarChart3,
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Film,
  Gamepad2,
  Gem,
  Gift,
  Handshake,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Package,
  Palmtree,
  PiggyBank,
  Plane,
  Rocket,
  Shield,
  Shirt,
  ShoppingBag,
  Smartphone,
  Tag,
  Target,
  TrendingUp,
  Trophy,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import { getIconLabel, resolveIconKey } from '@/lib/icons';
import { cn } from '@/lib/utils';

const ICON_COMPONENTS = {
  'arrow-left-right': ArrowLeftRight,
  banknote: Banknote,
  'bar-chart': BarChart3,
  'book-open': BookOpen,
  briefcase: Briefcase,
  car: Car,
  coffee: Coffee,
  coins: Coins,
  'credit-card': CreditCard,
  film: Film,
  gamepad: Gamepad2,
  gem: Gem,
  gift: Gift,
  handshake: Handshake,
  'heart-pulse': HeartPulse,
  home: Home,
  landmark: Landmark,
  laptop: Laptop,
  package: Package,
  palmtree: Palmtree,
  'piggy-bank': PiggyBank,
  plane: Plane,
  rocket: Rocket,
  shield: Shield,
  shirt: Shirt,
  'shopping-bag': ShoppingBag,
  smartphone: Smartphone,
  tag: Tag,
  target: Target,
  'trending-up': TrendingUp,
  trophy: Trophy,
  utensils: Utensils,
  wallet: Wallet,
  zap: Zap,
};

/**
 * Renderiza un icono monocromático Lucide a partir de una clave o de un emoji legacy de DB.
 */
export function EntityIcon({ name, fallback = 'tag', className = 'size-4', strokeWidth = 1.75 }) {
  const key = resolveIconKey(name, fallback);
  const Icon = ICON_COMPONENTS[key] || Tag;
  return <Icon className={cn('shrink-0', className)} strokeWidth={strokeWidth} aria-hidden="true" />;
}

/**
 * Selector visual de iconos monocromáticos para formularios de cuentas, categorías y metas.
 */
export function IconPicker({ options, value, onChange, fallback = 'tag' }) {
  const currentKey = resolveIconKey(value, fallback);
  return (
    <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
      {options.map((iconKey) => {
        const isSelected = currentKey === iconKey;
        const label = getIconLabel(iconKey);
        return (
          <button
            key={iconKey}
            type="button"
            onClick={() => onChange(iconKey)}
            title={label}
            aria-label={label}
            aria-pressed={isSelected}
            className={cn(
              'flex h-9 w-full items-center justify-center rounded-lg border transition-all cursor-pointer',
              isSelected
                ? 'border-app-accent-border bg-app-accent text-app-accent-contrast shadow-xs'
                : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground dark:bg-zinc-950/60'
            )}
          >
            <EntityIcon name={iconKey} className="size-4" />
          </button>
        );
      })}
    </div>
  );
}
