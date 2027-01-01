import type { ButtonHTMLAttributes } from 'react'

const VARIANTS = {
  primary: 'bg-structure px-4 py-2 font-medium text-sheet',
  secondary: 'border border-ink/55 bg-sheet px-4 py-2 font-medium',
  quiet: 'px-2 py-1 font-medium text-structure underline',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`min-h-11 rounded disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  )
}
