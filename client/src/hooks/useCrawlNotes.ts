import { selectRoot, selectScopeUrl, useCrawlStore } from '../store/crawlStore';

import { coversWholeSite, redirectsToWholeSite } from '../engine/scope';
import { limitSentence, redirectSentence, sectionSentence } from '../engine/statusText';

interface UseCrawlNotesReturn {
  section: string | null;
  redirect: string | null;
  limit: string | null;
}

export const useCrawlNotes = (): UseCrawlNotesReturn => {
  const root = useCrawlStore(selectRoot);
  const scopeUrl = useCrawlStore(selectScopeUrl);
  const firstLeftOutUrl = useCrawlStore((s) => s.firstLeftOutUrl);

  return {
    section: coversWholeSite(scopeUrl) ? null : sectionSentence(scopeUrl),
    redirect: root?.finalUrl && redirectsToWholeSite(root) ? redirectSentence(root.url, root.finalUrl) : null,
    limit: firstLeftOutUrl ? limitSentence(firstLeftOutUrl, scopeUrl) : null,
  };
};
