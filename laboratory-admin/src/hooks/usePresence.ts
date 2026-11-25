import { useEffect, useState } from 'react';

/**
 * Keeps an element mounted while it animates out.
 *  - mounted: render the element at all
 *  - visible: apply the "shown" classes (flips one frame after mounting so the
 *             enter transition runs, and flips off before unmounting so the
 *             exit transition runs)
 */
export function usePresence(open: boolean, duration = 200) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      let raf1 = 0;
      let raf2 = 0;
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setVisible(true));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    const timeout = setTimeout(() => setMounted(false), duration);
    return () => clearTimeout(timeout);
  }, [open, duration]);

  return { mounted, visible };
}
