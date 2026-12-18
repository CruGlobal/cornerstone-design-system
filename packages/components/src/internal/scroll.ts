import { getOffset } from './offset.js';

const locks = new Set();

/** Returns the width of the document's scrollbar */
function getScrollbarWidth() {
  const documentWidth = document.documentElement.clientWidth;
  return Math.abs(window.innerWidth - documentWidth);
}

/**
 * Used in conjunction with `scrollbarWidth` to set proper body padding in case the user has padding already on the `<body>` element.
 */
function getExistingBodyPadding() {
  const padding = Number(getComputedStyle(document.body).paddingRight.replace(/px/, ''));

  if (isNaN(padding) || !padding) {
    return 0;
  }

  return padding;
}

/**
 * Prevents body scrolling. Keeps track of which elements requested a lock so multiple levels of locking are possible
 * without premature unlocking.
 */
export function lockBodyScrolling(lockingEl: HTMLElement) {
  locks.add(lockingEl);

  // When the first lock is created, set the scroll lock size to match the scrollbar's width to prevent content from
  // shifting. We only do this on the first lock because the scrollbar width will measure zero after overflow is hidden.
  if (!document.documentElement.classList.contains('cs-scroll-lock')) {
    /** Scrollbar width + body padding calculation can go away once Safari has scrollbar-gutter support. */
    const scrollbarWidth = getScrollbarWidth() + getExistingBodyPadding(); // must be measured before the `cs-scroll-lock` class is applied

    let scrollbarGutterProperty = getComputedStyle(document.documentElement).scrollbarGutter;

    // default is auto, unsupported browsers is "undefined"
    if (!scrollbarGutterProperty || scrollbarGutterProperty === 'auto') {
      scrollbarGutterProperty = 'stable';
    }

    /** Sometimes the scrollbar width is 1px, even then, we assume nothing is overflowing. */
    if (scrollbarWidth < 2) {
      // if there's no scrollbar, just set it to an empty string so whatever the user has set gets used. This is useful if the page is not overflowing and showing a scrollbar, or if the user has overflow: hidden, or any other reason a scrollbar may not be showing.
      scrollbarGutterProperty = '';
    }
    document.documentElement.style.setProperty('--cs-scroll-lock-gutter', scrollbarGutterProperty);
    document.documentElement.classList.add('cs-scroll-lock');
    document.documentElement.style.setProperty('--cs-scroll-lock-size', `${scrollbarWidth}px`);
  }
}

/**
 * Unlocks body scrolling. Scrolling will only be unlocked once all elements that requested a lock call this method.
 */
export function unlockBodyScrolling(lockingEl: HTMLElement) {
  locks.delete(lockingEl);

  if (locks.size === 0) {
    document.documentElement.classList.remove('cs-scroll-lock');
    document.documentElement.style.removeProperty('--cs-scroll-lock-size');
  }
}

/**
 * How much of each edge of a scroll container something else covers, in CSS pixels: a sticky header at the top, pinned
 * columns at the inline start. `top` and `bottom` are physical. `inlineStart` and `inlineEnd` follow the container's
 * `direction`, so inline start is the left edge in LTR and the right edge in RTL. A target that is sticky, or inside a
 * sticky ancestor, already lives in those bands, so on the axis it sticks on it is measured without the insets.
 */
export interface ScrollInsets {
  top?: number;
  bottom?: number;
  inlineStart?: number;
  inlineEnd?: number;
}

/**
 * Scrolls an element into view of its container. If the element is already in view, nothing will happen.
 *
 * Without `insets`, the container's whole border box counts as visible, so an element can stop behind a scrollbar or
 * under a sticky edge. Pass `insets`, even `{}`, to measure only the area inside the borders and scrollbars and to
 * keep the element clear of what covers each edge (WCAG 2.4.11 Focus Not Obscured).
 */
export function scrollIntoView(
  element: HTMLElement,
  container: HTMLElement,
  direction: 'horizontal' | 'vertical' | 'both' = 'vertical',
  behavior: 'smooth' | 'auto' = 'smooth',
  insets?: ScrollInsets,
) {
  if (insets) {
    scrollIntoInsetView(element, container, direction, behavior, insets);
    return;
  }

  const offset = getOffset(element, container);
  const offsetTop = offset.top + container.scrollTop;
  const offsetLeft = offset.left + container.scrollLeft;
  const minX = container.scrollLeft;
  const maxX = container.scrollLeft + container.offsetWidth;
  const minY = container.scrollTop;
  const maxY = container.scrollTop + container.offsetHeight;

  if (direction === 'horizontal' || direction === 'both') {
    if (offsetLeft < minX) {
      container.scrollTo({ left: offsetLeft, behavior });
    } else if (offsetLeft + element.clientWidth > maxX) {
      container.scrollTo({ left: offsetLeft - container.offsetWidth + element.clientWidth, behavior });
    }
  }

  if (direction === 'vertical' || direction === 'both') {
    if (offsetTop < minY) {
      container.scrollTo({ top: offsetTop, behavior });
    } else if (offsetTop + element.clientHeight > maxY) {
      container.scrollTo({ top: offsetTop - container.offsetHeight + element.clientHeight, behavior });
    }
  }
}

/**
 * The `insets` path of `scrollIntoView`. It works in viewport pixels from `getBoundingClientRect()` and moves by a
 * difference with one `scrollBy()`, so RTL's negative `scrollLeft` never enters into it and a smooth scroll on both
 * axes is one scroll, not two that cancel each other.
 */
function scrollIntoInsetView(
  element: HTMLElement,
  container: HTMLElement,
  direction: 'horizontal' | 'vertical' | 'both',
  behavior: 'smooth' | 'auto',
  insets: ScrollInsets,
) {
  const sticky = stickyAxes(element, container);
  const { top = 0, bottom = 0 }: ScrollInsets = sticky.vertical ? {} : insets;
  const { inlineStart = 0, inlineEnd = 0 }: ScrollInsets = sticky.horizontal ? {} : insets;
  const style = getComputedStyle(container);
  const rtl = style.direction === 'rtl';
  const box = container.getBoundingClientRect();
  const target = element.getBoundingClientRect();

  // The client box excludes borders and scrollbars. It is found from the inline-start border because WebKit leaves a
  // left-hand RTL scrollbar out of `clientLeft`. Assumes the scrollbar is at the inline end, as the engines draw it.
  const clientTop = box.top + container.clientTop;
  const clientLeft = rtl
    ? box.right - parseFloat(style.borderRightWidth) - container.clientWidth
    : box.left + parseFloat(style.borderLeftWidth);
  const left = clientLeft + (rtl ? inlineEnd : inlineStart);
  const right = clientLeft + container.clientWidth - (rtl ? inlineStart : inlineEnd);

  // In RTL the inline start is the right edge, so the axis is mirrored to let it win when the target is too wide.
  const dx =
    direction === 'vertical'
      ? 0
      : rtl
        ? -distanceToFit(-target.right, -target.left, -right, -left)
        : distanceToFit(target.left, target.right, left, right);
  const dy =
    direction === 'horizontal'
      ? 0
      : distanceToFit(target.top, target.bottom, clientTop + top, clientTop + container.clientHeight - bottom);

  if (dx !== 0 || dy !== 0) {
    container.scrollBy({ left: dx, top: dy, behavior });
  }
}

/**
 * How far to scroll so the span from `start` to `end` sits between `min` and `max`. When the span is longer than the
 * room, its start edge wins, so the start of a tall or wide element is never pushed out of view to show its end.
 */
function distanceToFit(start: number, end: number, min: number, max: number) {
  if (start < min) {
    return start - min;
  }

  if (end > max) {
    return Math.min(end - max, start - min);
  }

  return 0;
}

/** Which axes the element, or an ancestor below the container, is `position: sticky` on. Crosses shadow roots. */
function stickyAxes(element: Element, container: Element) {
  const axes = { vertical: false, horizontal: false };

  for (let node: Element | null = element; node && node !== container; node = composedParent(node)) {
    const style = getComputedStyle(node);
    if (style.position === 'sticky') {
      axes.vertical ||= style.top !== 'auto' || style.bottom !== 'auto';
      axes.horizontal ||= style.left !== 'auto' || style.right !== 'auto';
    }
  }

  return axes;
}

function composedParent(node: Element): Element | null {
  if (node.assignedSlot) {
    return node.assignedSlot;
  }

  const root = node.getRootNode();
  return node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}
