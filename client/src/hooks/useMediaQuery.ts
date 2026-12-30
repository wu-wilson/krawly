import { useEffect, useState } from 'react';

export const PHONE_QUERY = '(width < 40rem)';

export const WIDE_QUERY = '(width >= 64rem)';

export const COARSE_QUERY = '(pointer: coarse)';

export const TOUCH_QUERY = `${PHONE_QUERY}, ${COARSE_QUERY}`;

export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);

  useEffect(() => {
    const media = window.matchMedia(query);
    const handleChange = () => setMatches(media.matches);
    handleChange();
    media.addEventListener('change', handleChange);
    return () => media.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
};
