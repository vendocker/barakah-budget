import { cn } from '@barakah/ui/lib/utils';
import { control } from './styles';

/** A line of the side menu. */
export const menuRow = cn(
  control,
  'flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-start text-[15px] text-foreground [&>svg]:size-5 [&>svg]:shrink-0',
);
