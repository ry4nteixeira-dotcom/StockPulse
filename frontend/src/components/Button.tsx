import type { ButtonHTMLAttributes } from 'react'

const VARIANTS = {
  primary: 'bg-action px-4 py-2 font-semibold text-white',
  secondary: 'border border-ink/25 bg-ink/5 px-4 py-2 font-semibold',
  quiet: 'px-2 py-1 font-medium text-structure underline',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded-xl transition-transform duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}
