import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

/** Also for links that look like a button. */
export const buttonVariants = cva(
  'inline-flex min-h-13 items-center justify-center gap-2 rounded-lg px-4 py-2 text-base transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground font-semibold focus-visible:outline-foreground',
        outline:
          'border border-border-strong font-medium text-foreground focus-visible:outline-primary',
        ghost: 'font-medium text-foreground hover:bg-muted focus-visible:outline-primary',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export function Button({
  className,
  variant,
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  );
}
