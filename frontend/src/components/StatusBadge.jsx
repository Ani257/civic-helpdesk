import { Clock, Loader2, CheckCircle2 } from 'lucide-react';

const STATUS_CONFIG = {
  Open: {
    icon: Clock,
    bg: 'bg-yellow-100',
    text: 'text-yellow-800',
    border: 'border-yellow-300',
    label: 'Open',
  },
  'In Progress': {
    icon: Loader2,
    bg: 'bg-blue-100',
    text: 'text-blue-800',
    border: 'border-blue-300',
    label: 'In Progress',
  },
  Resolved: {
    icon: CheckCircle2,
    bg: 'bg-green-100',
    text: 'text-green-800',
    border: 'border-green-300',
    label: 'Resolved',
  },
};

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-xs gap-0.5',
  md: 'px-3 py-1 text-xs gap-1',
  lg: 'px-4 py-1.5 text-sm gap-1.5',
};

const ICON_SIZES = {
  sm: 'w-3 h-3',
  md: 'w-3.5 h-3.5',
  lg: 'w-4 h-4',
};

export default function StatusBadge({ status, size = 'md' }) {
  const config = STATUS_CONFIG[status] || {
    icon: null,
    bg: 'bg-gray-100',
    text: 'text-gray-800',
    border: 'border-gray-300',
    label: status,
  };
  const sizeClass = SIZE_CLASSES[size];
  const iconSize = ICON_SIZES[size];

  if (!config.icon) {
    return (
      <span className={`inline-flex items-center rounded-full font-medium border ${config.border} ${config.bg} ${config.text} ${sizeClass}`}>
        {status}
      </span>
    );
  }

  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center rounded-full font-medium border ${config.border} ${config.bg} ${config.text} ${sizeClass}`}>
      <Icon className={iconSize} aria-hidden="true" />
      {config.label}
    </span>
  );
}