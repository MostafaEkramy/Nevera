import React from 'react';
import { Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/utils/helpers';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'cream';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: LucideIcon;
  iconPosition?: 'start' | 'end';
  fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      icon: Icon,
      iconPosition = 'start',
      fullWidth = false,
      children,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]';

    const variants = {
      primary:
        'bg-burgundy-primary hover:bg-burgundy-wine text-white shadow-sm hover:shadow focus-visible:ring-burgundy-primary',
      cream:
        'btn-cream bg-[#FFF9F0] hover:bg-white text-[#4A002D] shadow-md hover:shadow-lg focus-visible:ring-burgundy-rose font-bold',
      secondary:
        'bg-blush/60 hover:bg-blush text-burgundy-deep dark:bg-burgundy-deep/40 dark:text-cream dark:hover:bg-burgundy-deep/60 focus-visible:ring-burgundy-rose',
      outline:
        'border-2 border-burgundy-primary text-burgundy-primary hover:bg-burgundy-primary hover:text-white dark:border-burgundy-rose dark:text-burgundy-rose dark:hover:bg-burgundy-rose dark:hover:text-burgundy-deep focus-visible:ring-burgundy-primary',
      ghost:
        'text-burgundy-primary hover:bg-burgundy-primary/10 dark:text-cream dark:hover:bg-white/10',
      danger:
        'bg-rose-600 hover:bg-rose-700 text-white focus-visible:ring-rose-500',
    };

    const sizes = {
      sm: 'text-xs px-3 py-1.5 gap-1.5 h-8',
      md: 'text-sm px-4 py-2.5 gap-2 h-10',
      lg: 'text-base px-6 py-3.5 gap-2.5 h-12',
    };

    const isCream = variant === 'cream';
    const computedStyle = isCream
      ? { color: '#4A002D', backgroundColor: '#FFF9F0', ...props.style }
      : props.style;

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        style={computedStyle}
        className={cn(
          baseStyles,
          variants[variant],
          sizes[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          Icon && iconPosition === 'start' && <Icon className="w-4 h-4 shrink-0" />
        )}
        {children}
        {!loading && Icon && iconPosition === 'end' && (
          <Icon className="w-4 h-4 shrink-0" />
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
export default Button;
