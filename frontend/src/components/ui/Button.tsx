import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary: 'bg-espresso-900 text-cream-50 hover:bg-espresso-700 focus-visible:ring-babyblue-400',
  secondary: 'bg-babyblue-400 text-espresso-900 hover:bg-babyblue-300 font-semibold focus-visible:ring-espresso-700',
  outline: 'border border-cream-300 bg-cream-50 text-espresso-900 hover:bg-cream-200 focus-visible:ring-babyblue-400',
  danger: 'bg-red-700 text-cream-50 hover:bg-red-800 focus-visible:ring-red-400',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2 text-sm rounded-xl',
  lg: 'px-6 py-3 text-base rounded-xl',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}) => (
  <button
    className={`sd-pressable inline-flex items-center justify-center gap-2 font-medium focus:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    {...props}
  >
    {children}
  </button>
);
