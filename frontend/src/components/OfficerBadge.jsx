import { User, Users, Shield } from 'lucide-react'

const OFFICER_CONFIG = {
  1: {
    level: 1,
    role: 'Junior Engineer (JE)',
    icon: User,
    color: 'bg-blue-100',
    text: 'text-blue-800',
    border: 'border-blue-300',
  },
  2: {
    level: 2,
    role: 'Assistant Executive Engineer (AEE)',
    icon: Users,
    color: 'bg-orange-100',
    text: 'text-orange-800',
    border: 'border-orange-300',
  },
  3: {
    level: 3,
    role: 'Executive Engineer (EE)',
    icon: Shield,
    color: 'bg-red-100',
    text: 'text-red-800',
    border: 'border-red-300',
  },
}

export function OfficerBadge({ level, size = 'md' }) {
  const config = OFFICER_CONFIG[level] || OFFICER_CONFIG[1]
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

export function useOfficerRole(level) {
  const config = OFFICER_CONFIG[level] || OFFICER_CONFIG[1]
  return {
    level: config.level,
    role: config.role,
  }
}