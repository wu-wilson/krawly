const DOUBLE_TAP_MS = 500;
const DOUBLE_TAP_PX = 24;

const TAP_START = 'pointerdown';
export const TAP_END = 'pointerup';
const FOCUS_MOVE = 'mousedown';
const PRESS = 'click';
const TAP_EVENTS = [TAP_START, TAP_END, FOCUS_MOVE, PRESS] as const;

export const isSecondTap = (first: MouseEvent, e: MouseEvent): boolean =>
  e.timeStamp - first.timeStamp <= DOUBLE_TAP_MS && Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) <= DOUBLE_TAP_PX;

export const ignoreSecondTapOnSomethingNew = (first: MouseEvent): void => {
  const ignoreIfSecond = (e: MouseEvent) => {
    const onSomethingNew = e.target !== first.target;
    if (!onSomethingNew || !isSecondTap(first, e)) return;
    e.preventDefault();
    e.stopPropagation();
  };
  for (const type of TAP_EVENTS) window.addEventListener(type, ignoreIfSecond, true);
  setTimeout(() => {
    for (const type of TAP_EVENTS) window.removeEventListener(type, ignoreIfSecond, true);
  }, DOUBLE_TAP_MS);
};
