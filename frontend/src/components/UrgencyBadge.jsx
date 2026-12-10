import { Shield, Zap, AlertCircle, Clock } from 'lucide-react'

const URGENCY_CONFIG = {
  E: {
    code: 'E',
    label: 'Emergency',
    color: 'bg-red-100',
    text: 'text-red-800',
    border: 'border-red-300',
    icon: Zap,
    sla_hours: 2,
  },
  A1: {
    code: 'A1',
    label: 'Urgent',
    color: 'bg-orange-100',
    text: 'text-orange-800',
    border: 'border-orange-300',
    icon: AlertCircle,
    sla_hours: 12,
  },
  A2: {
    code: 'A2',
    label: 'Normal',
    color: 'bg-amber-100',
    text: 'text-amber-800',
    border: 'border-amber-300',
    icon: Clock,
    sla_hours: 48,
  },
  A3: {
    code: 'A3',
    label: 'Low',
    color: 'bg-yellow-100',
    text: 'text-yellow-800',
    border: 'border-yellow-300',
    icon: Shield,
    sla_hours: 72,
  },
}

export function UrgencyBadge({ code, size = 'md' }) {
  const config = URGENCY_CONFIG[code] || {
    code: 'A2',
    label: 'Normal',
    color: 'bg-amber-100',
    text: 'text-amber-800',
    border: 'border-amber-300',
    icon: Clock,
    sla_hours: 48,
  }
  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-3 py-1 text-xs',
    lg: 'px-4 py-1.5 text-sm',
  }
  const iconSizes = {
    sm: 'w-3 h-3',
    md: 'w-3.5 h-3.5',
    lg: 'w-4 h-4',
  }

  const sc = sizeClasses[size] || sizeClasses.md
  const is = iconSizes[size] || iconSizes.md

  return (
    <span className={`inline-flex items-center rounded-full ${config.color} ${config.text} ${config.border} ${sc}`}>
      {config.icon && <config.icon className={is} aria-hidden="true" />}
      {config.label}
    </span>
  )
}

export function useUrgencySLA(code) {
  const config = URGENCY_CONFIG[code] || URGENCY_CONFIG.A2
  return {
    hours: config.sla_hours,
    label: `${config.sla_hours} hrs`,
  }
}