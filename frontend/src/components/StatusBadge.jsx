import { Clock, RefreshCw, CheckCircle2 } from 'lucide-react';

const STATUS_CONFIG = {
  Open: {
    icon: Clock,
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
    label: 'Open',
  },
  'In Progress': {
    icon: RefreshCw,
    classes: 'bg-sky-50 text-sky-700 border-sky-200',
    dot: 'bg-sky-500',
    label: 'In Progress',
  },
  Resolved: {
    icon: CheckCircle2,
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    label: 'Resolved',
  },
};

const SIZE_CLASSES = {
  sm: 'px-2.5 py-0.5 text-xs gap-1.5',
  md: 'px-3 py-1 text-xs gap-1.5',
  lg: 'px-3.5 py-1.5 text-sm gap-2',
};

const ICON_SIZES = {
  sm: 'w-3 h-3',
  md: 'w-3.5 h-3.5',
  lg: 'w-4 h-4',
};

export default function StatusBadge({ status, size = 'md' }) {
  const config = STATUS_CONFIG[status] || {
    icon: Clock,
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
    label: status || 'Unknown',
  };
  const Icon = config.icon;
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const iconSize = ICON_SIZES[size] || ICON_SIZES.md;

  return (
    <span
      className={`inline-flex items-center font-semibold rounded-full border whitespace-nowrap ${config.classes} ${sizeClass}`}
    >
      <Icon className={iconSize} aria-hidden="true" />
      <span>{config.label}</span>
    </span>
  );
}
