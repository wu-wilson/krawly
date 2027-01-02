---
paths:
  - ".railway/railway.ts"
  - "server/package.json"
  - "server/src/**/*.ts"
---

# The Proxy

The proxy makes every request in a crawl. What the crawl does with each reply is in `/crawl-engine`.

## Checking the Target

To guard against SSRF, every address a hostname resolves to must be public unicast, checked at connect time so the address validated is the address dialed. Redirects are followed manually so each hop is validated again.

- `lookupPublicAddressesOnly` checks what a hostname resolves to. IP literals never reach a lookup, so `assertIpLiteralIsPublic` checks those, and it lets every hostname through, so it's no protection on its own.
- `assertNoCredentials` runs first, because fetch would echo a URL's credentials back in its error.

## Looking Up Hosts

- Lookups use Node's `Resolver`, which asks the DNS servers directly and doesn't tie up a thread. It never reads the hosts file, so `localhost` and anything under it count as loopback by name.
- Each lookup gets its own `Resolver`. A shared one shortens its timeout after quick answers, and would give up on a slow host after about a second.
- A lookup stops when its request does. undici doesn't tell a lookup which request it's for, so `lookupSignal` carries that request's signal.
- Both record types are asked for at once, and both have to answer or give up before anything is dialed, since either could hold a private address. If only one gives addresses, those are used.
- If neither does, the host is unknown only when both say there's no such record. Otherwise the lookup failed or timed out.
- IPv4 addresses come first, so a site still loads where IPv6 doesn't work.
- An address that doesn't answer within `TRY_NEXT_ADDRESS_AFTER_MS` is given up for the next one. Node's own half a second is too short when a connection's first packet gets lost, since the retry comes a second later. If the rest fail too, the page reads "Couldn't connect" rather than "Timed out", because the site didn't get the full `REQUEST_TIMEOUT_MS`.

## Making the Request

- `REQUEST_TIMEOUT_MS` and `MAX_REDIRECTS` have to match `CRAWL_LIMITS` in `client/src/engine/limits.ts`.
- A HEAD is repeated as a GET when it gets an error, a dropped connection, or a reply that can't be parsed, since some servers only answer a GET properly. A 429 isn't repeated, because it's asking for fewer requests. Nor is a failure the HEAD can't have caused, like a failed lookup, a refused connection, a bad certificate, or headers over the limit. A timeout leaves no time to repeat it. A reset during the TLS handshake is repeated too, because undici reports it just like one after the HEAD.
- `responseTime` covers every hop but leaves out a HEAD that was repeated, since counting both would make a broken link look twice as slow.
- Requests go over HTTP/1.1. undici would use HTTP/2 wherever a site offers it, which can change how the site responds, so `allowH2` is off for both the agent and its connector.
- The proxy opens a new connection after each HEAD on purpose. undici closes the old one in case the server wrongly sends a body with its reply. With `reset: false`, a late body can be read as the site's next reply, so working pages show as broken and their links are lost.
- A connection to a site is closed once it has been idle for `MAX_IDLE_CONNECTION_MS`, even if the site asks for longer, which can be minutes. Otherwise idle connections would pile up.
- A request the browser abandons is abandoned upstream too. The server needs Node 26.1 or later, because 26.0.0 never closes the replies queued on a dropped connection, so a visitor's place would never be freed.

## Reading the Reply

- The proxy returns every redirect it received, in order, beside the final response. That includes the one that goes past the redirect cap, which it doesn't follow.
- Raw bytes in a `Location` header are escaped one by one, so the destination is requested as the server sent it, whatever its encoding.
- `MAX_RESPONSE_HEADERS_BYTES` limits the headers a site can reply with, since undici's default of 16 KB makes some working sites show as broken. Chrome accepts nearly 256 KB, but a site can fill that with tiny headers, which take up far more memory than their own size. At that limit, one visitor's open requests could hold over 1 GB.
- `MAX_REPLY_OVERHEAD_BYTES` limits everything in a reply besides its body. Chunk sizes count too, so it leaves room for a full-size page sent in chunks of about 50 bytes. `replyOverhead.ts` enforces it through undici's diagnostics channels, which are experimental, so check that it still works after upgrading undici.
- `MAX_RAW_BODY_BYTES` limits a body before it's decompressed. It's above `MAX_BODY_SIZE_BYTES` because the proxy receives more than it has read, and a page that's too long should be cut, not show an error.
- `tlsOverhead.ts` limits what a site sends over TLS besides its replies, such as certificates and session tickets, since undici never sees any of it. Each connection gets `MAX_TLS_OVERHEAD_BYTES`, which leaves room for large certificates, plus `MAX_TLS_OVERHEAD_SHARE` of what its replies take up, since every TLS record adds a few bytes of its own. Only long pages sent in tiny records go over that, like one over 400 KB in records of 100 bytes. Node reads an HTTPS connection without telling JavaScript, so each one goes through a JavaScript stream that can count its bytes. The TLS socket decides when that stream reads and when it closes, because a page can still be on its way through when the site hangs up, and would be lost. This relies on how Node and undici work inside, so check pages from sites that close each connection after upgrading either.
- `/fetch` returns a body only for a successful (2xx) HTML page, since an error page's links belong to the site's error template.
- A response compressed more than once keeps its status and headers but has no body, so its links aren't read. undici starts decoding before `fetch` returns, so an interceptor on the agent empties each chunk first. The empty chunks are still passed on, because undici uses them to close a 205 that wrongly has a body.
- `MAX_BODY_SIZE_BYTES` limits a page's own bytes, and writing them as JSON can make them longer. A page whose JSON would be over twice that limit is cut to a length that always fits. Few real pages grow that much, but one near the limit in an old encoding can, like Thai in windows-874.
- `readCappedBody` joins a page's chunks into blocks as they arrive, so the memory it holds follows the page's size, not how many chunks it came in.
- Pages are decoded by their byte-order mark, then the charset in their Content-Type, then the first `<meta>` near the top that names one, and UTF-8 otherwise. A charset that doesn't exist is passed over, and UTF-16 in a `<meta>` means UTF-8, since the tag couldn't be found in a page that really was UTF-16. That way links in a legacy encoding resolve as they would in a browser.

## Handling Errors

- A site's failure is a normal answer, a 200 with `status: 0` and an `error`. `proxyFetch` returns it for a redirect it won't follow, and for any `SiteError`, which the target checks throw themselves and `throwSiteError` makes from anything undici reports.
- The client goes by the words in that `error`, so rewording one means changing `describeFailure` in `client/src/engine/statusText.ts` too (see Node Statuses in `/crawl-engine`).
- Any other error is a bug in the proxy. It reaches `errorHandler`, which logs it with its stack trace and answers with a 500.
- The client shows a 400 as a broken link, and blames the proxy for any other reply that isn't a 200 (see Proxy Failures in `/crawl-engine`).
- The lookup and the interceptor run inside undici, so a bug in either looks like a failed request. `isProxyBug` spots one by its error, a kind JavaScript throws itself and with no `code`. Node's errors do have a `code`, and since a site can cause some of them, they count as the site's. So does anything else, because a list of network errors with one missing would blame the proxy for a site's failure. It can't spot a bug in the interceptor's `onResponseData`, where undici swallows the error, so the page times out and nothing is logged.

## Limiting Visitors

- Each visitor has a rate limit (`RATE_LIMIT_PER_MINUTE`) and a cap on open requests (`MAX_IN_FLIGHT_PER_IP`), whose defaults are in the README. The cap is there because each open request can hold a large page in memory. `/fetch` and `/head` share it, and it leaves room for a few crawls at a time.
- A visitor is counted by `X-Real-IP` rather than through Express's `trust proxy`. When the header is missing, as in local dev, the socket's address is used. IPv6 is counted by a whole block (`IPV6_CLIENT_PREFIX_LENGTH`), since providers give each customer one.
- A visitor's connection is closed if a reply on it hasn't been fully sent within `REPLY_TIMEOUT_MS` of its request arriving. That's 2 seconds after the client gives up, so nobody still waiting is cut off. `TimeLimitedResponse` is the class the server makes every reply from, so none goes without the limit. It's the socket that gets destroyed, since Node doesn't fully clean up a response destroyed while it's still waiting its turn on the connection.
- A request has to arrive in full within `RECEIVE_TIMEOUT_MS`. Node only looks for late ones every 30 seconds, so `connectionsCheckingInterval` is set to the same value, and a late one is closed within 20 seconds.
- A request's headers can take up to `MAX_REQUEST_HEADERS_BYTES`, since the address to check is in its query string. Few sites accept an address over 16 KB, and encoding one can triple its length, so nearly any that works will fit. Node refuses a longer one with a 431 before Express sees it. That reply has no CORS headers, so the browser can't read it and the page shows as "Proxy unavailable".

## Logging

- Each request is logged on one line. It names the page by its origin and path only, since the rest of an address can be private, and an address the proxy never got to or couldn't use is `N/A`. A reply that never finished says `cut off` if the time limit closed it, or `aborted` if the visitor left.
- Targets and errors are logged in quotes, and stack traces are indented, so a newline in one can't start a fake log line.

## Shutting Down

Railway sends SIGTERM when a new deploy takes over. The proxy then closes each connection after one more reply, since one in use by a crawl would never fall idle. Idle ones close right away.

- Node counts a connection as idle once its reply is ended, even if most of it is still unsent, so `proxyHandler.ts` only ends a reply after sending it.
- An idle connection to an HTTPS site keeps the proxy running until `MAX_IDLE_CONNECTION_MS` closes it, since undici can't reach it through the stream in `tlsOverhead.ts` to let the process exit.
- `drainingSeconds` in `.railway/railway.ts` has to stay above `REPLY_TIMEOUT_MS` so open requests can finish.
- The signal can arrive twice, once from the host and once from npm, so the handler uses `process.on`. With `process.once`, the second would kill the proxy.
- The start script uses `exec` so the proxy replaces npm's shell, which could otherwise stop without passing the signal on.

## Deploying

`.railway/railway.ts` sets up both the proxy and the client. Keep its `branch: null`. Naming a branch would probably turn on auto deploys, and leaving it out makes the SDK send `"main"`, which the plan doesn't show.
