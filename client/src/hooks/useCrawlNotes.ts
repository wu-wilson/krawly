import { selectScopeUrl, useCrawlStore } from '../store/crawlStore';

import { coversWholeSite } from '../engine/scope';
import { limitSentence, sectionSentence } from '../engine/statusText';

interface UseCrawlNotesReturn {
  section: string | null;
  limit: string | null;
}

export const useCrawlNotes = (): UseCrawlNotesReturn => {
  const scopeUrl = useCrawlStore(selectScopeUrl);
  const firstLeftOutUrl = useCrawlStore((s) => s.firstLeftOutUrl);

  return {
    section: coversWholeSite(scopeUrl) ? null : sectionSentence(scopeUrl),
    limit: firstLeftOutUrl ? limitSentence(firstLeftOutUrl, scopeUrl) : null,
  };
};
