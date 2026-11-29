import { useEffect, type RefObject } from 'react';

const TOOLBAR_ITEM_SELECTOR = 'button:not([hidden]):not([disabled]), a[href]:not([hidden])';

export function getFocusgroupAttr(orientation: 'horizontal' | 'vertical' = 'horizontal'): Record<string, string> {
  return {
    focusgroup: orientation === 'vertical' ? 'toolbar wrap block' : 'toolbar wrap',
  };
}

/**
 * Progressive-enhancement roving-tabindex fallback for `focusgroup="toolbar wrap"`.
 * Only activates when the browser does not natively support `HTMLElement.prototype.focusGroup`.
 */
export function useToolbarFocusgroupFallback(toolbarRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar) return;
    if (typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype) {
      return;
    }

    const getItems = (): HTMLElement[] =>
      Array.from(bar.querySelectorAll<HTMLElement>(TOOLBAR_ITEM_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el.getClientRects().length > 0 || el.isConnected
      );

    const syncTabIndexes = (activeEl?: HTMLElement | null) => {
      const items = getItems();
      if (items.length === 0) return;
      const target = activeEl && items.includes(activeEl) ? activeEl : items[0];
      for (const item of items) {
        item.tabIndex = item === target ? 0 : -1;
      }
    };

    syncTabIndexes();

    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (!target) return;
      const items = getItems();
      if (items.includes(target)) {
        syncTabIndexes(target);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const items = getItems();
      if (items.length === 0) return;

      const currentIndex = items.findIndex((item) => item === document.activeElement);
      if (currentIndex === -1) return;

      const vertical = bar.getAttribute('aria-orientation') === 'vertical';
      const rtl = typeof window !== 'undefined' && window.getComputedStyle(bar).direction === 'rtl';

      let nextIndex: number | null = null;
      if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = items.length - 1;
      } else if (vertical) {
        if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % items.length;
        else if (event.key === 'ArrowUp') nextIndex = (currentIndex - 1 + items.length) % items.length;
      } else {
        if (event.key === 'ArrowRight') {
          nextIndex = (currentIndex + (rtl ? -1 : 1) + items.length) % items.length;
        } else if (event.key === 'ArrowLeft') {
          nextIndex = (currentIndex + (rtl ? 1 : -1) + items.length) % items.length;
        }
      }

      if (nextIndex === null) return;
      event.preventDefault();
      const nextEl = items[nextIndex];
      syncTabIndexes(nextEl);
      nextEl.focus();
    };

    bar.addEventListener('focusin', handleFocusIn);
    bar.addEventListener('keydown', handleKeyDown);
    return () => {
      bar.removeEventListener('focusin', handleFocusIn);
      bar.removeEventListener('keydown', handleKeyDown);
    };
  }, [toolbarRef]);
}
