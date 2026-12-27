export const ignoreRepeatsThatActAgain = (): void => {
  let press: KeyboardEvent | null = null;

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!e.repeat) {
      press = e;
      return;
    }
    if (mayRepeat(e, press)) return;
    e.preventDefault();
    e.stopPropagation();
  };

  window.addEventListener('keydown', handleKeyDown, true);
};

const mayRepeat = (e: KeyboardEvent, press: KeyboardEvent | null): boolean => {
  const types = e.key.length === 1;
  const acts = e.key === 'Enter' || e.key === 'Escape';
  if (!types && !acts) return true;
  if (!press || press.defaultPrevented || press.target !== e.target) return false;
  return types || (e.target instanceof Element && e.target.closest('[data-repeats-while-held]') !== null);
};
