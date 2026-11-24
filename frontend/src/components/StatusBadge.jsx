import { Clock, Loader2, CheckCircle2 } from 'lucide-react';

const STATUS_CONFIG = {
  Open: { icon: Clock, color: 'bg-yellow-100 text-yellow-800', label: 'Open' },
  'In Progress': { icon: Loader2, color: 'bg-blue-100 text-blue-800', label: 'In Progress' },
  Resolved: { icon: CheckCircle2, color: 'bg-green-100 text-green-800', label: 'Resolved' },
};

export default function StatusBadge({ status, size = 'md' }) {
  const config = STATUS_CONFIG[status] || { icon: null, color: 'bg-gray-100 text-gray-800', label: status };
  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-xs',
    lg: 'px-3 py-1 text-sm',
  };

  if (!config.icon) {
    return (
      <span className={`inline-flex items-center rounded-full font-medium ${config.color} ${sizeClasses[size]}`}>
        {status}
      </span>
    );
  }

  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-medium ${config.color} ${sizeClasses[size]}`}>
      <Icon className={size === 'sm' ? 'w-3 h-3' : size === 'md' ? 'w-3.5 h-3.5' : 'w-4 h-4'} aria-hidden="true" />
      {config.label}
    </span>
  );
}