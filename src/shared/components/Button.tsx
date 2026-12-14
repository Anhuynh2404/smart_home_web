import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/shared/utilities/format';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-colors duration-150 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'bg-[#1A4D43] text-white shadow-sm hover:bg-[#143D35] dark:bg-[#2D8A78] dark:hover:bg-[#247364]',
        secondary:
          'bg-[#F8F9FA] text-gray-700 hover:bg-gray-100 dark:bg-[#18272D] dark:text-foreground dark:hover:bg-muted',
        outline:
          'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-border dark:bg-[#131F24] dark:text-gray-200 dark:hover:bg-muted',
        ghost: 'text-gray-700 hover:bg-gray-100/80 dark:text-foreground dark:hover:bg-muted',
        destructive:
          'bg-red-50 text-red-600 ring-1 ring-inset ring-red-600/15 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-400 dark:ring-red-400/20 dark:hover:bg-red-950/60',
      },
      size: {
        sm: 'h-9 px-3.5 text-xs',
        md: 'h-10 px-4 py-2.5',
        lg: 'h-11 px-6',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, disabled, children, ...props },
    ref
  ) => {
    const classes = cn(buttonVariants({ variant, size }), className);

    if (asChild) {
      return (
        <Slot ref={ref} className={classes} {...props}>
          {children}
        </Slot>
      );
    }

    return (
      <button
        ref={ref}
        className={classes}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
