const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 24;
const TAP_EVENTS = ['pointerup', 'mousedown', 'click'] as const;

export const ignoreSecondTap = (first: MouseEvent): void => {
  const ignoreIfSecond = (e: MouseEvent) => {
    const nearby = Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) <= DOUBLE_TAP_PX;
    if (!nearby || e.target === first.target) return;
    e.preventDefault();
    e.stopPropagation();
  };
  for (const type of TAP_EVENTS) window.addEventListener(type, ignoreIfSecond, true);
  setTimeout(() => {
    for (const type of TAP_EVENTS) window.removeEventListener(type, ignoreIfSecond, true);
  }, DOUBLE_TAP_MS);
};
