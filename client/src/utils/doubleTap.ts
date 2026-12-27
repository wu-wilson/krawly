const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 24;

export const TAP_END = 'pointerup';
const FOCUS_MOVE = 'mousedown';
const PRESS = 'click';
const TAP_EVENTS = [TAP_END, FOCUS_MOVE, PRESS] as const;

export const ignoreSecondTapOnSomethingNew = (first: MouseEvent): void => {
  const ignoreIfSecond = (e: MouseEvent) => {
    const nearby = Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) <= DOUBLE_TAP_PX;
    const onSomethingNew = e.target !== first.target;
    if (!nearby || !onSomethingNew) return;
    e.preventDefault();
    e.stopPropagation();
  };
  for (const type of TAP_EVENTS) window.addEventListener(type, ignoreIfSecond, true);
  setTimeout(() => {
    for (const type of TAP_EVENTS) window.removeEventListener(type, ignoreIfSecond, true);
  }, DOUBLE_TAP_MS);
};
