import { Loader2 } from 'lucide-react'

const variants = {
  primary: 'bg-primary-600 text-white hover:bg-primary-700 focus-visible:outline-primary-500',
  accent: 'bg-accent-600 text-white hover:bg-accent-700',
  brand: 'bg-brand-600 text-white hover:bg-brand-700',
  secondary: 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50',
  ghost: 'text-slate-600 hover:bg-slate-100',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  outlineLight: 'border border-white/40 text-white hover:bg-white/10',
}
const sizes = { sm: 'h-8 px-3 text-sm', md: 'h-10 px-4 text-sm', lg: 'h-12 px-6 text-base' }

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon: Icon,
  as: Tag = 'button',
  className = '',
  children,
  disabled,
  ...props
}) {
  const isButton = Tag === 'button'
  return (
    <Tag
      {...(isButton ? { type: props.type || 'button', disabled: disabled || loading } : {})}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : Icon && <Icon className="h-4 w-4" aria-hidden />}
      {children}
    </Tag>
  )
}
