import { useEffect, useRef, useState } from 'react';

/** Whether a form is open; closing it gives the focus back to the button that opened it. */
export function useForm() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) button.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return { open, button, show: () => setOpen(true), close: () => setOpen(false) };
}

/** For the heading of a list of `length` entries: a deleted one takes the focus with it. */
export function useListHeading(length: number) {
  const heading = useRef<HTMLHeadingElement>(null);
  const count = useRef(length);
  useEffect(() => {
    const fewer = length < count.current;
    count.current = length;
    if (fewer && document.activeElement === document.body) heading.current?.focus();
  }, [length]);
  return heading;
}
