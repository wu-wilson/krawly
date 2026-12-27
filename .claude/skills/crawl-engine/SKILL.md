---
name: crawl-engine
description: Reference for how the browser-based crawl engine works — queue flow, concurrency, hard caps, proxy interaction, redirects, and node lifecycle.
user-invocable: true
---

# Crawl Engine

The crawl engine (`client/src/engine/`) is a queue-based, breadth-first web crawler. It fetches pages through the server proxy to bypass CORS restrictions.

## Modules

- `crawler.ts` — Manages the crawl lifecycle: URL queue, concurrency control, depth tracking, domain scope, the URL limit, and pause, resume, and stop.
- `limits.ts` — The hard caps, shared with the landing page's spec list, plus the slow-response threshold (`SLOW_RESPONSE_MS`, 1 second, checked with `isSlow`), `isHtml`, the case-insensitive HTML content-type check, and `followsLinks` (see Flow).
- `parser.ts` — Extracts URLs from HTML using the browser's native DOMParser. Each link carries its absolute address as linked, minus the fragment (`href`), its normalized `id`, the element it came from, and a resource type. `<link>` tags count only for rels that load a resource (stylesheet, icon, apple-touch-icon, mask-icon, manifest, preload, modulepreload); hints like `preconnect` and `dns-prefetch`, feeds, and endpoints like pingback are ignored, since checking them would report false errors. Image map areas count as page links. Images include `<picture>` sources and audio is read too. Forms count only when they submit with GET, for the same reason. `srcset` is read the way browsers read it (commas can sit inside a URL), in linear time so a huge run of commas or spaces can't freeze the tab. A `<meta http-equiv="refresh">` target counts as a page link (a quoted target ends at its closing quote), relative links resolve against the page's `<base href>`, and links carrying a username or password are left out entirely (no node, edge, or check). The proxy decodes pages by their byte-order mark, else the charset their Content-Type or a `<meta>` near the top declares (UTF-8 otherwise), so links in a legacy encoding resolve as a browser would.
- `urlUtils.ts` — Normalizes URLs: lowercases hostnames, strips default ports, removes fragments and trailing slashes, sorts query parameters (keeping repeated keys in order, and leaving a query that isn't UTF-8 as written), and strips a fixed set of tracking params (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, `fbclid`, `gclid`, `mc_cid`, `mc_eid` — exact match, no wildcard). It also holds `toCrawlUrl`, which turns a typed or shared address into a crawlable URL (adding https:// and rejecting hosts without a dot or with a username or password), plus `hostOf`, `isSameHost`, and `readableUrl`, which decodes a percent-encoded path for display and search.
- `statusText.ts` — Everything the UI says about a node or the crawl: reason phrases, plain wording for failed requests, explanations of a sentence or two, type labels, display paths and map labels, the crawl's status sentence, announcement, and map summary, and the page-limit note.
- `types.ts` — Shared TypeScript types: `CrawlNode`, `CrawlEdge`, `CrawlStatus`, `NodeStatus`, `ResourceType`, `ProxyResponse`.

## Flow

1. User submits a URL → engine adds it to the queue at depth 0.
2. Engine dequeues URLs up to the concurrency cap and fetches them in parallel through the server proxy.
3. For each successful (2xx) HTML response that's still on the crawl's host after any redirects: parse all links and enqueue new URLs at depth + 1. Error pages are never parsed, since their links belong to the site's error template, and a page that redirected elsewhere isn't part of the site.
4. URLs go to the proxy's `/head` when any of these are true: external host, non-`page` resource type, or already at `maxDepth` (`followsLinks` in `limits.ts`). The rest go to `/fetch`.
5. As soon as any request finishes, the next queued URL takes its slot, except that a depth finishes before the next one starts. That way a page is always recorded at its shortest distance from the start, however the responses are timed. The loop runs until the queue is empty. Once the URL cap is reached, new links are left out, though they still count in their page's `outbound`; the first one left out fires `onLimitReached`, which drives the limit notice.

## Scope

The crawl's host starts as the start URL's host. If the start page redirects to another host (example.com to www.example.com), the scope follows the final URL, so the rest of the site isn't treated as external. The final URL also becomes an alias of the start page, so links back to it join the start node instead of adding a duplicate.

Requests always use the address exactly as it was linked. The normalized form is only a deduplication key, kept in a visited Set so the same page is never fetched twice: requesting it instead would turn every `/about/` link into a redirect to `/about`.

## Redirects

The proxy returns every redirect it received, in order, as `redirects: [{ url, status }]` beside the final response. That includes the one that goes past the cap below, which it doesn't follow. For a `redirect` node, the UI shows the first hop's code ("301 Moved Permanently") and the full chain in the detail panel.

## Proxy Internals

- IP literals never reach a lookup, so `assertIpLiteralIsPublic` checks them separately. It lets every hostname through and leaves those to `lookupPublicAddressesOnly`, so it's no protection on its own. `assertNoCredentials` runs first, because fetch would echo a URL's credentials back in its error.
- The npm scripts raise `UV_THREADPOOL_SIZE` because each DNS lookup holds a pool thread until it answers. Node's default of 4 lets only two run at once, so a couple of dead hosts would hold up every other site.
- A visitor is counted by `X-Real-IP`, not through Express's `trust proxy`, or by the socket's address when the header is missing, as in local dev. IPv6 is counted by a whole block (`IPV6_CLIENT_PREFIX_LENGTH`), since providers hand each customer a block of addresses to rotate through.
- Open requests are capped because each one can hold a large page in memory. `/fetch` and `/head` share the cap, which leaves room for a few crawls at a time.
- `onRequestOrResponseClose` listens to both because when a socket drops, Node 22.16 never closes the response to a pipelined request still queued on it, only the request. Node 26.15 closes both.
- `responseTime` covers every hop but leaves out a HEAD that a GET then repeated, which would make a broken link look twice as slow. A 429 is never repeated because it's asking for fewer requests.
- Raw bytes in a `Location` header are escaped one by one, so the destination is requested as the server sent it, whatever its encoding.
- Targets and errors are logged in quotes, so a newline in one can't start a fake log line.
- Railway sends SIGTERM when a new deploy takes over. The proxy then closes each connection after one more reply, since one in use by a crawl would never fall idle. `drainingSeconds` in `.railway/railway.ts` has to stay above the request timeout so open requests can finish.

## Node Statuses

- `queued` — discovered, waiting for a request slot
- `pending` — being fetched
- `healthy` — 2xx at the requested address
- `redirect` — redirected before a 2xx, or answered a 3xx the proxy doesn't follow (no destination, or a 300 or 304)
- `broken` — 4xx, 5xx, or no response (timeout, unknown host, private address, too many redirects), even after a redirect, or a fault while handling the page, so the rest of the crawl carries on
- `skipped` — in flight (its request ends in an `AbortError`) or queued when the crawl was stopped, so never checked ("Not checked" in the UI); not counted as broken

## Hard Caps (not user-configurable, see `limits.ts`)

- Max concurrent requests: 6
- Max crawl depth: 3
- Max total URLs: 200
- Per-request timeout: 10 seconds at the proxy (`REQUEST_TIMEOUT_MS`). The client aborts 2 seconds later, so the proxy's own timeout reply arrives first; when the client's clock runs out instead, the proxy never answered.
- Redirects followed per URL: 5 (`MAX_REDIRECTS` on the server, mirrored for copy in `CRAWL_LIMITS.maxRedirects`)
- No retries — each URL gets one attempt. The proxy checks a URL that answers HEAD with an error (other than 429) again with a GET, since some servers only answer a GET properly.

## Constraints

- A page's links to itself aren't recorded, so link counts, edges, and exports leave them out.
- The concurrency cap is the only client-side throttle. The server's rate limit defaults to 1000 requests per IP per minute (`RATE_LIMIT_PER_MINUTE`), with at most 24 open at once (`MAX_IN_FLIGHT_PER_IP`). A failure of the proxy itself (a 429, an outage, no answer in time, or a reply without the expected shape) is recorded as a failed request, not as the target's status, and its copy blames the proxy rather than the site.
- Pausing starts no new requests; those already in flight finish, and a crawl whose queue empties while paused completes.
- The engine reports discoveries and updates through `CrawlerCallbacks`; `hooks/useCrawl.ts` routes them into the Zustand store in real time and calls the crawler's `pause`, `resume`, and `stop` when the store's status changes. Anything a crawler reports after its crawl is replaced or cleared is dropped, so it can't write into the next one. The store records the end time, time spent paused, and whether the crawl finished or was stopped, which together drive the status sentence ("Crawled 46 pages in 4.0 seconds", "Stopped at 23 pages").
