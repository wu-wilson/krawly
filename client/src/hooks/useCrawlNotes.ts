import { selectScopeUrl, useCrawlStore } from '../store/crawlStore';

import { coversWholeSite } from '../engine/scope';
import { LIMIT_SENTENCE, sectionSentence } from '../engine/statusText';

interface UseCrawlNotesReturn {
  section: string | null;
  limit: string | null;
}

export const useCrawlNotes = (): UseCrawlNotesReturn => {
  const scopeUrl = useCrawlStore(selectScopeUrl);
  const limitReached = useCrawlStore((s) => s.limitReached);

  return {
    section: coversWholeSite(scopeUrl) ? null : sectionSentence(scopeUrl),
    limit: limitReached ? LIMIT_SENTENCE : null,
  };
};
