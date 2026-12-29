interface DoubleTapLimit {
  ms: number;
  px: number;
}

interface Tap {
  event: MouseEvent;
  control: Element | null;
}

const DOUBLE_TAP: DoubleTapLimit = { ms: 350, px: 24 };
export const SLOW_DOUBLE_TAP: DoubleTapLimit = { ms: 500, px: 24 };

const CONTROLS = 'a, button, canvas, input, select';

export const isSecondTap = (first: MouseEvent, e: MouseEvent, { ms, px }: DoubleTapLimit): boolean =>
  e.timeStamp - first.timeStamp <= ms && Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) <= px;

export const ignoreSecondTapsOnSomethingNew = (): void => {
  let last: Tap | null = null;
  let ignoredPress: PointerEvent | null = null;

  const handlePointerDown = (e: PointerEvent) => {
    ignoredPress = isSecondTapOnSomethingNew(last, e) ? e : null;
    if (ignoredPress) ignore(e);
  };

  const handlePointerUp = (e: PointerEvent) => {
    if (e.pointerId === ignoredPress?.pointerId) {
      ignoredPress = e;
      ignore(e);
    } else {
      last = { event: e, control: controlAt(e) };
    }
  };

  const handleMouse = (e: MouseEvent) => {
    const pressedWithKey = e.detail === 0;
    if (pressedWithKey) return;
    const endsIgnoredPress = ignoredPress !== null && isSecondTap(ignoredPress, e, DOUBLE_TAP);
    if (endsIgnoredPress || isSecondTapOnSomethingNew(last, e)) ignore(e);
    else last = { event: e, control: controlAt(e) };
  };

  window.addEventListener('pointerdown', handlePointerDown, true);
  window.addEventListener('pointerup', handlePointerUp, true);
  window.addEventListener('mousedown', handleMouse, true);
  window.addEventListener('click', handleMouse, true);
};

const isSecondTapOnSomethingNew = (last: Tap | null, e: MouseEvent): boolean => {
  if (!last?.control) return false;
  const { event: first, control } = last;
  const limit = control.closest('[data-slow-double-tap]') ? SLOW_DOUBLE_TAP : DOUBLE_TAP;
  return isSecondTap(first, e, limit) && controlAt(e) !== control && controlAt(first) !== control;
};

const controlAt = ({ clientX, clientY }: MouseEvent): Element | null =>
  document.elementFromPoint(clientX, clientY)?.closest(CONTROLS) ?? null;

const ignore = (e: MouseEvent): void => {
  e.preventDefault();
  e.stopPropagation();
};
