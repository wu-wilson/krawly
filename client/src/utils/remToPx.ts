export const remToPx = (rem: number): number => rem * parseFloat(getComputedStyle(document.documentElement).fontSize);
