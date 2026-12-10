import { AlertOctagon, Flame, Clock, MinusCircle, HelpCircle } from 'lucide-react';

export const PRIORITY_MAP = {
  E: {
    code: 'E',
    label: 'Critical',
    slaHours: 2,
    hex: '#DC2626',
    classes: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/10',
    dot: 'bg-rose-600',
    icon: AlertOctagon,
  },
  A1: {
    code: 'A1',
    label: 'High',
    slaHours: 12,
    hex: '#EA580C',
    classes: 'bg-orange-50 text-orange-700 border-orange-200 ring-orange-500/10',
    dot: 'bg-orange-600',
    icon: Flame,
  },
  A2: {
    code: 'A2',
    label: 'Medium',
    slaHours: 48,
    hex: '#D97706',
    classes: 'bg-amber-50 text-amber-800 border-amber-200 ring-amber-500/10',
    dot: 'bg-amber-500',
    icon: Clock,
  },
  A3: {
    code: 'A3',
    label: 'Low',
    slaHours: 72,
    hex: '#2563EB',
    classes: 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/10',
    dot: 'bg-blue-600',
    icon: MinusCircle,
  },
};

const SIZE_CLASSES = {
  xs: 'px-2 py-0.5 text-[11px] gap-1',
  sm: 'px-2.5 py-0.5 text-xs gap-1.5',
  md: 'px-3 py-1 text-xs gap-1.5',
  lg: 'px-3.5 py-1.5 text-sm gap-2',
};

const ICON_SIZES = {
  xs: 'w-3 h-3',
  sm: 'w-3.5 h-3.5',
  md: 'w-3.5 h-3.5',
  lg: 'w-4 h-4',
};

export function PriorityBadge({ code, size = 'md', showCode = true }) {
  const normalized = typeof code === 'string' ? code.trim().toUpperCase() : '';
  const config = PRIORITY_MAP[normalized];
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const iconSize = ICON_SIZES[size] || ICON_SIZES.md;

  if (!config) {
    return (
      <span
        className={`inline-flex items-center font-semibold rounded-full border bg-slate-100 text-slate-600 border-slate-200 whitespace-nowrap ${sizeClass}`}
      >
        <HelpCircle className={iconSize} aria-hidden="true" />
        <span>Unassigned</span>
      </span>
    );
  }

  const Icon = config.icon;
  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border whitespace-nowrap ${config.classes} ${sizeClass}`}
      aria-label={`Priority ${config.label} (${config.code})`}
    >
      <Icon className={iconSize} aria-hidden="true" />
      <span>{showCode ? `${config.code} · ${config.label}` : config.label}</span>
    </span>
  );
}

export default PriorityBadge;
