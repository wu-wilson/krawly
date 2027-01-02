---
name: crawl-engine
description: How the crawl and the proxy behind it work, and why. Covers the queue, scope, link parsing, redirects, node statuses, rechecks, and hard caps, plus the proxy's security, limits, and logs. Read it before changing client/src/engine/ or server/.
user-invocable: true
---

# Crawl Engine

The crawl engine (`client/src/engine/`) is a breadth-first crawler that runs in the browser. It fetches everything through the server proxy, since CORS would block it from reading other sites directly. Each request skips the browser's cache, because Firefox would answer a reopened tab from it and could show a site as down after it's back up.

## Modules

- `crawler.ts` runs the crawl: depth, the URL limit, and following links.
- `rechecker.ts` checks a finished crawl's broken pages again.
- `checkQueue.ts` works through the checks for both, lowest level first, with the concurrency cap, pause, resume, and stop.
- `pageCheck.ts` checks one page through the proxy and turns the reply into the node's fields.
- `scope.ts` decides what the crawl covers, whose links it reads, and which links wait for the section.
- `parser.ts` finds the links in a page's HTML, and `linkWords.ts` reads what each one says.
- `urlUtils.ts` normalizes addresses, turns a typed or shared one into a crawlable URL (`toCrawlUrl`), and decodes percent-encoded ones for display and search (`readableUrl`).
- `limits.ts` holds the hard caps, which the landing page's spec list also reads, and small rules shared with the UI, like what counts as slow (`isSlow`, 1 second or more).
- `statusText.ts` holds what the UI says about a node or the crawl.

## Flow

1. The start URL joins the queue at depth 0.
2. The engine takes URLs off the queue up to the concurrency cap. A page in the crawl's scope that's short of the maximum depth goes to `/fetch`. Everything else goes to `/head`, since its links won't be read (`followsLinks` in `scope.ts`): links that leave the scope, files like scripts and images, and pages at the maximum depth.
3. `/fetch` returns a body only for a successful (2xx) HTML page, since an error page's links belong to the site's error template. The new links in it join the queue one level deeper, though in a section crawl the ones that leave the section wait (see Section Pages First). Bot checks aren't read, though they can come with a 202. Neither is a page that redirected out of the crawl's scope, except the start page, because the scope moves with it (see Scope).
4. As soon as a request finishes, the next URL takes its slot, except that a depth finishes before the next one starts. That way a page is always recorded at its shortest distance from the start.
5. The crawl ends when the queue is empty and nothing is in flight, even while it's paused, or when it's stopped. Pausing starts no new requests, but those in flight still finish.

Once the crawl reaches its URL limit, new links are left out, though they still count in their page's `outbound`. The first one left out fires `onLimitReached` with its address, since the limit notice depends on whether a section ran out of places for its own pages or only for links that leave it.

### Section Pages First

In a section crawl, the section's own pages get the 200 places before any links that leave it. A site's menu can hold more links than the section has pages, and would otherwise take most of the places as soon as it's found.

- Only the address decides what's the section's own. An image or script inside its path is, and one outside it isn't, even when the section's pages use it.
- Links that leave wait in the queue one level past the deepest pages (`OUTSIDE_LEVEL`), so by the time their turn comes, everything in the section has been found and checked.
- Each one joins the map when its turn comes, while there's room. If they all joined at once, a map that looked nearly finished would suddenly jump.
- `heldBack` keeps every edge that points to a waiting link, so it joins with the ring, parent, "Linked from" list, and link words it was found with. It never holds more links than the URL limit, since no more could fit.
- A stopped crawl leaves out the links that are still waiting, since the map never showed them.

A crawl of a whole site holds nothing back, so links to other sites take places as they're found.

## Checking Broken Pages Again

Once a crawl is over, whether it finished or was stopped, "Retry broken links" rechecks every broken page, whatever the filters show, and "Check again" in a broken page's details rechecks just that one. Each gets the same request the crawl sent, since some servers answer a GET and a HEAD differently. The caps, pause, and stop are the crawl's too, but there's no waiting for a depth to finish.

A recheck never adds pages or edges. If a fixed page has links, they aren't followed, and its details say so.

A page stays `broken`, with its old result, until its new answer arrives. That keeps the counts, filters, and report right along the way, and leaves a page as it was if no answer comes. The recheck's own progress goes in the node's `recheck`, which is cleared when a page joins a new one, so only the latest counts:

- `checking`: its request is in flight, so it reads "Checking" and gets the map's fetching ring. Stopping clears this. Pages still waiting for a slot aren't marked.
- `answered`: its new answer is in, even when it's another error. It counts as fixed if it's now `healthy` or `redirect` (`isFixed` in `limits.ts`), and as one that couldn't be checked if it's now `blocked`.
- `failed`: the proxy failed (see Proxy Failures) or Krawly's own code did, so there's no new answer. It counts as neither checked nor fixed.

A `failed` page also gets `keptEarlierResult`, which lasts until a recheck marks the page `answered`, even if a later one is stopped or never reaches it. From it, the report says "Couldn't check again", and the details say the result is an earlier one if Krawly has ever managed to check the page. The JSON export leaves both fields out.

## Scope

The start address sets what the crawl covers. A bare host covers the whole site, and an address with a path covers only that section of it. Links that leave the scope, to the rest of the site or to another one, are checked and shown but not followed. `scope.ts` holds the whole rule, as one address whose host and path are the scope.

- `/docs` covers itself and everything under it, but not `/docs-old`. Paths match a segment at a time, ignoring case, percent-encoding, and extra slashes, since sites link to the same place in different ways.
- An address that names a page file (`PAGE_FILE`) covers its folder, since nothing sits under a file. So `/docs/intro.html` covers `/docs`, and `/index.html` the whole site. It's a list of extensions because a dot alone can be a version or a name, as in `/3.12` or `/next.js`.
- The query and fragment don't count.

A start page that redirects can move the scope, so the host always follows the final URL. The path comes from the first of these that covers where the redirect landed:

1. **The start address.** `/docs` going to `/docs/intro` still covers `/docs`, and example.com going to www.example.com/en covers the whole site.
2. **The first address on the final host.** example.com/docs going to docs.example.com and then to its `/welcome` covers all of docs.example.com.
3. **The final URL.** `/docs` going to `/en/docs` covers `/en/docs`.

So a section can turn into the whole site, as when `/docs` goes to `/` or to a page file beside it, like `/docs.html`. A note then says where the address redirects and that links are followed across the whole site (`redirectsToWholeSite`), since someone could take the map for just their section.

After any redirect, the final URL also becomes an alias of the start page, so links back to it join the start node instead of adding a duplicate.

Crawl whole site starts from the home page of the host the section landed on. If the start page failed, it uses the typed address's host instead, since the redirect may have gone to a site the visitor never meant, such as a sign-in page.

## Addresses

A URL is requested exactly as it was linked, minus its fragment. The normalized form is only a key for spotting duplicates. Requesting it instead would turn every `/about/` link into a redirect to `/about`.

Normalizing drops the fragment, a trailing slash, and a fixed set of tracking params, which match exactly rather than by prefix. It also sorts the query, keeping repeated keys in order. A query that isn't UTF-8 keeps its order and its tracking params, since re-encoding it would lose bytes.

Percent-escapes are uppercased, since `%c3` and `%C3` are the same byte. None in a path are decoded, because some servers find `/~user` but not `/%7Euser`.

`toCrawlUrl` rejects hosts without a dot and addresses with a username or password.

## Reading Links

Before reading a page, the parser takes out every `name`, and the `id` of fields, images, and objects. The browser lets those stand in for a form's or the document's own methods, so a field named `matches` would make `form.matches()` throw and a working page show as broken. The removing goes through `Document.prototype` and `Element.prototype`, which a page can't replace. Other ids are harmless and stay, because removing one that hundreds of forms share can freeze the tab.

The parser skips anything where a check would report a false error:

- `<link>` tags count only for rels that load a resource, such as stylesheets, icons, and preloads, not for hints like `preconnect`, feeds, or endpoints like pingback.
- Forms count only when they submit with GET.
- Links to `/cdn-cgi/l/email-protection` never count. Cloudflare puts them in place of email addresses, and requesting one returns a 404.

Beyond that:

- Around an address, only the whitespace a browser ignores is dropped, such as spaces, tabs, and line breaks. A non-breaking space is part of the address, so a link pasted with one is broken. `trim()` and `\s` would drop it and hide that.
- `srcset` can hold commas inside a URL. It's matched in linear time, so a huge run of commas or spaces can't freeze the tab.
- A `<meta http-equiv="refresh">` target counts as a page link, and a quoted one ends at its closing quote.
- Links carrying a username or password are left out entirely, with no node, edge, or check.
- A page's links to itself aren't recorded, so link counts, edges, and exports leave them out. The parser passes over most `#section` links, and the crawler drops the rest (`discoverLinks` in `crawler.ts`).

### Link Words

A broken page's details quote the link to fix on each page. For that, an edge holds the `words` of the first link that has any, and a `linkCount` of the tags in the page's HTML that point to the target. A tag counts once, even if several of its attributes name the target.

The browser can make several elements from one tag. It splits a link that wraps a block inside a paragraph, and copies what's in a chosen `<option>` into `<selectedcontent>`. The copies look just like separate links, so `<a>` tags are counted in a second parse, renamed to `<param>`. A `<param>` can't hold anything, so it's never split, and unclosed ones don't nest and slow the page down. Closing tags are renamed too, since inside an SVG it can.

Everything else is counted by element, and nothing inside `<selectedcontent>` counts. A link that leaves with no count, like a picture written only there, counts its elements instead.

- A link's words are its text, without anything a visitor never sees, such as styles, `hidden` elements, and a video's fallback text. Separate blocks get a space between them. Inline tags don't, since they can sit inside a word.
- A link without text uses the alt text or label of a picture inside it, then its own `aria-label` or `title`.
- Everything else uses its own alt text, label, or title, and a `<source>` uses its image's or video's. The text in a form belongs to its fields, so it doesn't count.
- `<a>` and `<area>` links come before images, files, and embeds, wherever they are on the page, since their words are easier to spot.
- Words stop at 200 characters, because a link can wrap a whole article. The cut never splits a character, such as an emoji made of several.

Only links that get an edge, or are held back and may get one, have their words read, since a page can hold thousands more. The JSON export leaves the words and the count out.

Both parsed copies of a page are emptied once they've been read, because Chrome never frees one with a video or audio in it. So `parseLinks` passes its links to a callback, where the crawler reads their words, and empties the page when that returns.

## Redirects

The proxy returns every redirect it received, in order, beside the final response. That includes the one that goes past the redirect cap, which it doesn't follow.

A `redirect` node shows its first hop's code ("301 Moved Permanently"), or its own when there was no hop to follow. The details list the full chain for any page that redirected, including one that ended up broken or blocked. Node accepts some hosts that Firefox and Safari refuse, so when the browser can't parse an address, `displayPath` shows it whole.

## Node Statuses

- `queued`: discovered, and waiting for a request slot.
- `pending`: being fetched.
- `healthy`: a 2xx at the requested address.
- `redirect`: redirected before a 2xx, or answered a 3xx the proxy doesn't follow (no destination, or a 300 or 304).
- `blocked`: the final response is a bot check (`isBotCheck` in `pageCheck.ts`), whatever its code or the page's type, even after a redirect.
- `broken`: any other 4xx or 5xx, or no response (timeout, unknown host, invalid or private address, too many redirects), even after a redirect. An error in Krawly's own code marks the page broken too ("Krawly error"), so the rest of the crawl carries on, and is logged to the console.
- `skipped`: queued or in flight when the crawl was stopped. The UI says "Not checked", and it doesn't count as broken.

### Bot Checks

Some sites answer a crawler with a check that only a browser can pass, which says nothing about the page itself. Three services mark theirs with a header:

- **Cloudflare:** `cf-mitigated: challenge`.
- **AWS WAF:** `x-amzn-waf-action: challenge`, which comes with a 202, or `captcha`, which comes with a 405.
- **DataDome:** `x-datadome: protected`, but only with a 401 or 403, since pages that load may carry it too. DataDome doesn't document this one.

A site can turn Krawly away without any of these, such as with a plain 403 or 429, and that stays `broken`.

A bot check's code and time aren't the page's own. So the status reads "Blocked" with no code, the CSV leaves both blank, and the page never counts as slow. The node keeps the check's `httpStatus` and headers, which the JSON export and the details' redirect chain show, but its `responseTime` is null.

### Proxy Failures

When the proxy itself fails (a 429, an error in its own code, an outage, no answer in time, or a reply without the expected shape), `checkPage` reports `proxyFailed`, so it can't be taken for the site's answer. A crawl has no earlier result to show, so it records the page as a failed request, and the copy blames the proxy instead of the site.

A 400 isn't one of these. The proxy only sends it for an address it can't use, so the link itself is broken and reads "Invalid address". One example is a space in the host, as in `http:// www.partner.com/`. Chrome escapes the space and keeps the link, while Firefox and Safari can't parse it and leave it out.

## Hard Caps

These aren't user-configurable. The proxy enforces the timeout and the redirect cap, so `CRAWL_LIMITS` in `limits.ts` has to match its `REQUEST_TIMEOUT_MS` and `MAX_REDIRECTS`.

- 6 requests at once, which is the only throttle on the client.
- 3 levels deep.
- 200 URLs in all.
- 10 seconds per request. The client aborts 2 seconds later, so the proxy's own timeout reply arrives first. When the client's clock does run out, the proxy never answered. The 2 seconds have their own timer, because Chrome pauses a page the visitor leaves, and on Back it runs an overdue timer before the page can read the replies that came in meanwhile.
- 5 redirects followed per URL.
- One attempt per URL, with no retries. The proxy may still repeat a HEAD as a GET (see Making the Request).

## The Store

The engine reports discoveries and updates through `CrawlerCallbacks`. `hooks/useCrawl.ts` passes them to the Zustand store, and pauses, resumes, or stops the crawler when the store's status changes. Anything a crawler reports after its crawl is replaced or cleared is dropped, so it can't write into the next one.

`onStartPageAnswered` fires when the start page gives any HTTP response, even a redirect that leads nowhere, and saves the crawl to the visitor's recent crawls.

A recheck runs through the same statuses as a crawl (`crawling`, `paused`, `complete`), so the same controls work for both. `recheckIds` holds the pages in the latest one. From then on the status sentence is about them ("2 of 3 broken pages now work", "1 of 3 works, 1 couldn't be checked"), counted from their nodes by `recheckProgress`. `endReason` stays about the crawl itself, so a recheck counts as stopped when any of its pages is neither `answered` nor `failed`.

## The Proxy

### Checking the Target

- `lookupPublicAddressesOnly` checks what a hostname resolves to. IP literals never reach a lookup, so `assertIpLiteralIsPublic` checks those, and it lets every hostname through, so it's no protection on its own.
- `assertNoCredentials` runs first, because fetch would echo a URL's credentials back in its error.

### Looking Up Hosts

- Lookups use Node's `Resolver`, which asks the DNS servers directly and doesn't tie up a thread. It never reads the hosts file, so `localhost` and anything under it count as loopback by name.
- Each lookup gets its own `Resolver`. A shared one shortens its timeout after quick answers, and would give up on a slow host after about a second.
- A lookup stops when its request does. undici doesn't tell a lookup which request it's for, so `lookupSignal` carries that request's signal.
- Both record types are asked for at once, and both have to answer or give up before anything is dialed, since either could hold a private address. If only one gives addresses, those are used.
- If neither does, the host is unknown only when both say there's no such record. Otherwise the lookup failed or timed out.
- IPv4 addresses come first, so a site still loads where IPv6 doesn't work.
- An address that doesn't answer within `TRY_NEXT_ADDRESS_AFTER_MS` is given up for the next one. Node's own half a second is too short when a connection's first packet gets lost, since the retry comes a second later. If the rest fail too, the page reads "Couldn't connect" rather than "Timed out", because the site didn't get the full 10 seconds.

### Making the Request

- A HEAD is repeated as a GET when it gets an error, a dropped connection, or a reply that can't be parsed, since some servers only answer a GET properly. A 429 isn't repeated, because it's asking for fewer requests. Nor is a failure the HEAD can't have caused, like a failed lookup, a refused connection, a bad certificate, or headers over the limit. A timeout leaves no time to repeat it. A reset during the TLS handshake is repeated too, because undici reports it just like one after the HEAD.
- `responseTime` covers every hop but leaves out a HEAD that was repeated, since counting both would make a broken link look twice as slow.
- Requests go over HTTP/1.1. undici would use HTTP/2 wherever a site offers it, which can change how the site responds, so `allowH2` is off.
- The proxy opens a new connection after each HEAD on purpose. undici closes the old one in case the server wrongly sends a body with its reply. With `reset: false`, a late body can be read as the site's next reply, so working pages show as broken and their links are lost.
- Raw bytes in a `Location` header are escaped one by one, so the destination is requested as the server sent it, whatever its encoding.
- Pages are decoded by their byte-order mark, then the charset in their Content-Type, then the first `<meta>` near the top that names one, and UTF-8 otherwise. A charset that doesn't exist is passed over, and UTF-16 in a `<meta>` means UTF-8, since the tag couldn't be found in a page that really was UTF-16. That way links in a legacy encoding resolve as they would in a browser.
- `MAX_RESPONSE_HEADERS_BYTES` limits the headers a site can reply with, since undici's default of 16 KB makes some working sites show as broken. Chrome accepts nearly 256 KB, but a site can fill that with tiny headers, which take up far more memory than their own size. At that limit, one visitor's open requests could hold over 1 GB.
- `MAX_REPLY_OVERHEAD_BYTES` limits everything in a reply besides its body. Chunk sizes count too, so it leaves room for a full-size page sent in chunks of about 50 bytes. `replyOverhead.ts` enforces it through undici's diagnostics channels, which are experimental, so check that it still works after upgrading undici.
- `MAX_RAW_BODY_BYTES` limits a body before it's decompressed. It's above `MAX_BODY_SIZE_BYTES` because the proxy receives more than it has read, and a page that's too long should be cut, not show an error.
- `MAX_BODY_SIZE_BYTES` limits a page's own bytes, and writing them as JSON can make them longer. A page whose JSON would be over twice that limit is cut to a length that always fits. Few real pages grow that much, but one near the limit in an old encoding can, like Thai in windows-874.
- `readCappedBody` joins a page's chunks into blocks as they arrive, so the memory it holds follows the page's size, not how many chunks it came in.
- A response compressed more than once keeps its status and headers but has no body, so its links aren't read. undici starts decoding before `fetch` returns, so an interceptor on the agent empties each chunk first. The empty chunks are still passed on, because undici uses them to close a 205 that wrongly has a body.
- A request the browser abandons is abandoned upstream too. The server needs Node 26.1 or later, because 26.0.0 never closes the replies queued on a dropped connection, so a visitor's place would never be freed.

### Handling Errors

- `describeFailure` in `statusText.ts` picks what the visitor reads by the words in an error, so rewording one in the proxy or the engine means changing it too. Some of those words come from Node and OpenSSL. When they include `SSL alert number`, the site sent the error, so any certificate it mentions is one the site wanted from Krawly, not its own.
- A site's failure is a normal answer, a 200 with `status: 0` and an `error`. `proxyFetch` returns it for a redirect it won't follow, and for any `SiteError`, which the target checks throw themselves and `throwSiteError` makes from anything undici reports.
- Any other error is a bug in the proxy. It reaches `errorHandler`, which logs it with its stack trace and answers with a 500 (see Proxy Failures).
- The lookup and the interceptor run inside undici, so a bug in either looks like a failed request. `isProxyBug` spots one by its error, a kind JavaScript throws itself and with no `code`. Node's errors do have a `code`, and since a site can cause some of them, they count as the site's. So does anything else, because a list of network errors with one missing would blame the proxy for a site's failure. It can't spot a bug in the interceptor's `onResponseData`, where undici swallows the error, so the page times out and nothing is logged.

### Limiting Visitors

- Each visitor has a rate limit (`RATE_LIMIT_PER_MINUTE`) and a cap on open requests (`MAX_IN_FLIGHT_PER_IP`), whose defaults are in the README. The cap is there because each open request can hold a large page in memory. `/fetch` and `/head` share it, and it leaves room for a few crawls at a time.
- A visitor is counted by `X-Real-IP` rather than through Express's `trust proxy`. When the header is missing, as in local dev, the socket's address is used. IPv6 is counted by a whole block (`IPV6_CLIENT_PREFIX_LENGTH`), since providers give each customer one.
- A visitor's connection is closed if a reply on it hasn't been fully sent within `REPLY_TIMEOUT_MS` of its request arriving. That's 2 seconds after the client gives up, so nobody still waiting is cut off. `TimeLimitedResponse` is the class the server makes every reply from, so none goes without the limit. It's the socket that gets destroyed, since Node doesn't fully clean up a response destroyed while it's still waiting its turn on the connection.
- A request has to arrive in full within `RECEIVE_TIMEOUT_MS`. Node only looks for late ones every 30 seconds, so `connectionsCheckingInterval` is set to the same value, and a late one is closed within 20 seconds.
- A request's headers can take up to `MAX_REQUEST_HEADERS_BYTES`, since the address to check is in its query string. Few sites accept an address over 16 KB, and encoding one can triple its length, so nearly any that works will fit. Node refuses a longer one with a 431 before Express sees it. That reply has no CORS headers, so the browser can't read it and the page shows as "Proxy unavailable".
- A connection to a site is closed once it has been idle for `MAX_IDLE_CONNECTION_MS`, even if the site asks for longer, which can be minutes. Otherwise idle connections would pile up.

### Running It

- Each request is logged on one line. It names the page by its origin and path only, since the rest of an address can be private, and an address the proxy never got to or couldn't use is `N/A`. A reply that never finished says `cut off` if the time limit closed it, or `aborted` if the visitor left.
- Targets and errors are logged in quotes, and stack traces are indented, so a newline in one can't start a fake log line.
- Railway sends SIGTERM when a new deploy takes over. The proxy then closes each connection after one more reply, since one in use by a crawl would never fall idle. Idle ones close right away. Node counts one as idle once its reply is ended, even if most of it is still unsent, so `proxyHandler.ts` only ends a reply after sending it. `drainingSeconds` in `.railway/railway.ts` has to stay above `REPLY_TIMEOUT_MS` so open requests can finish. The signal can arrive twice, once from the host and once from npm, so the handler uses `process.on`. With `process.once`, the second would kill the proxy. The start script uses `exec` so the proxy replaces npm's shell, which could otherwise stop without passing the signal on.
