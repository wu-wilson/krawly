interface DoubleTapLimit {
  ms: number;
  px: number;
}

const DEFAULT_LIMIT: DoubleTapLimit = { ms: 350, px: 24 };

export const TAP_END = 'pointerup';
const TAP_EVENTS = ['pointerdown', TAP_END, 'mousedown', 'click'] as const;

export const isSecondTap = (first: MouseEvent, e: MouseEvent, { ms, px }: DoubleTapLimit): boolean =>
  e.timeStamp - first.timeStamp <= ms && Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) <= px;

export const ignoreSecondTapOnSomethingNew = (first: MouseEvent, limit = DEFAULT_LIMIT): void => {
  const ignoreIfSecond = (e: MouseEvent) => {
    const onSomethingNew = e.target !== first.target;
    if (!onSomethingNew || !isSecondTap(first, e, limit)) return;
    e.preventDefault();
    e.stopPropagation();
  };
  for (const type of TAP_EVENTS) window.addEventListener(type, ignoreIfSecond, true);
  setTimeout(() => {
    for (const type of TAP_EVENTS) window.removeEventListener(type, ignoreIfSecond, true);
  }, limit.ms);
};
