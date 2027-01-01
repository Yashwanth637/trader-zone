import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  ...props
}) => {
  if (variant === 'primary') {
    const innerSizes = {
      sm: 'text-xs px-3.5 py-1.5 gap-1.5 min-h-[30px]',
      md: 'text-sm px-5 py-2 gap-2 min-h-[36px]',
      lg: 'text-base px-6 py-2.5 gap-2.5 font-semibold min-h-[42px]'
    };
    return (
      <button
        className={`ff-btn-primary focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${className}`}
        {...props}
      >
        <span className={`ff-btn-inner ${innerSizes[size]}`}>
          {icon && <span className="shrink-0">{icon}</span>}
          {children}
        </span>
      </button>
    );
  }

  const base = 'inline-flex items-center justify-center font-medium rounded-full transition-all duration-200 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const sizeStyles = {
    sm: 'text-xs px-3.5 py-1.5 gap-1.5 min-h-[32px]',
    md: 'text-sm px-4 py-2 gap-2 min-h-[38px]',
    lg: 'text-base px-6 py-2.5 gap-2.5 font-semibold min-h-[44px]'
  };

  const variants = {
    secondary: 'ff-btn-glass',
    danger: 'bg-rose-500/12 hover:bg-rose-500/22 text-rose-400 border border-rose-500/30 hover:border-rose-500/50',
    success: 'ff-chip-green hover:brightness-110',
    outline: 'ff-btn-glass',
    ghost: 'text-muted hover:text-foreground hover:bg-black/5 dark:hover:bg-white/[0.06]'
  };

  return (
    <button
      className={`${base} ${sizeStyles[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      {children}
    </button>
  );
};
