import { cva } from 'class-variance-authority';
import { Slot } from 'radix-ui';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-all outline-none select-none cursor-pointer focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-app-accent-hover shadow-xs',
        outline:
          'border-border bg-background text-foreground hover:bg-muted dark:bg-zinc-900/60 dark:hover:bg-zinc-800',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost:
          'text-muted-foreground hover:bg-muted hover:text-foreground',
        destructive:
          'bg-rose-600 text-white hover:bg-rose-500 shadow-xs',
        'destructive-subtle':
          'bg-destructive/10 text-destructive hover:bg-destructive/20',
        link: 'text-foreground underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 gap-2 px-3.5 text-sm',
        sm: 'h-8 gap-1.5 rounded-md px-3 text-xs',
        xs: 'h-7 gap-1 rounded-md px-2 text-xs',
        lg: 'h-10 gap-2 px-5 text-sm',
        icon: 'size-9',
        'icon-sm': 'size-8 rounded-md',
        'icon-xs': 'size-7 rounded-md',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}) {
  const Comp = asChild ? Slot.Root : 'button';
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
