import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-border bg-secondary text-secondary-foreground',
        outline: 'border-border bg-transparent text-muted-foreground',
        accent: 'border-app-accent-border bg-app-accent-subtle text-app-accent-text',
        income: 'border-emerald-500/25 bg-income-subtle text-income',
        expense: 'border-rose-500/25 bg-expense-subtle text-expense',
        warning: 'border-amber-500/25 bg-warning-subtle text-warning',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, className }))}
      {...props}
    />
  );
}
