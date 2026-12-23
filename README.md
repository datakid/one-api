# One API

One API catches API changes that would break existing clients, before you ship them. It also turns an OpenAPI file into a TypeScript client or Postman collection, and turns a website URL into API requests you can run. Specs are processed locally, with no account or upload.

Built with Next.js 16, React 19 and Tailwind CSS 4.

## What you can do

### Check a pull request for breaking changes

Open **Contracts**, add the current and proposed spec, and get each change marked breaking, review or safe, plus a suggested version bump. **Copy for PR** gives you the result as Markdown.

The check knows which side of the API a change is on. Adding an enum value to a request is safe, while adding one to a response needs review because clients may not handle it. It covers operations, parameters, bodies, responses, nested schemas, limits and authentication, for OpenAPI 3.x and Swagger 2.0.

The same check runs from the command line:

```bash
npm run one-api -- diff old.yaml new.yaml
npm run one-api -- diff old.yaml new.yaml --format markdown --fail-on review
```

It exits with 0 when the check passes, 1 when it fails and 2 for invalid input. In GitHub Actions, for a spec stored in this repository as `openapi.yaml`:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
- uses: actions/setup-node@v4
  with:
    node-version: 24
- run: npm ci
- run: git show origin/${{ github.base_ref }}:openapi.yaml > /tmp/old.yaml
- run: node bin/one-api.mjs diff /tmp/old.yaml openapi.yaml
```

### Generate a client or Postman collection

Import a spec in **Explorer**, then choose **TypeScript client** or **Postman**. The client is one file with no dependencies. The CLI writes to standard output:

```bash
node bin/one-api.mjs client openapi.yaml > client.ts
node bin/one-api.mjs postman openapi.yaml > collection.json
```

### Try a public API from a URL

Paste a URL from one of the 29 catalog providers to get requests for that page as cURL, JavaScript, Python or HTTP. **Send request** runs one and shows the status, timing and response, with TypeScript types inferred from the JSON.

### Document a visual identity

Paste CSS, or a report from `public/inspector.js`, to get an inventory of colors, typography, spacing, shape and motion.

## Privacy

- Specs, stylesheets and reports stay in the browser tab.
- Nothing is sent until you press **Send request**, and then it goes directly to that provider.
- API keys stay in memory and are never added to snippets.
- Saved providers and the theme are kept in `localStorage`.

The production Content Security Policy allows HTTPS connections so that requests can reach providers.

## Limits

- External `$ref` files are not loaded. Contract checks report how many references were skipped.
- The contract check compares specs, not the behavior of a running API.
- Some providers block browser requests (CORS). Use the generated snippet for those.
- Spec files can be up to 5 MiB in the app. The imported operation list stops at 2,500 operations.
- Rate-limit notes can go out of date. Check the linked provider policy before automating.

## Development

Requires Node.js 20.9 or later.

```bash
npm ci
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
```

| Path | Purpose |
| --- | --- |
| `src/core/contract.mjs` | Contract comparison and Markdown report |
| `src/core/export.mjs` | TypeScript and Postman generation |
| `src/core/infer.mjs` | Types from JSON responses |
| `src/core/catalog.js` | Provider definitions |
| `src/core/spec.js` | Operation summaries |
| `src/core/identity.js`, `src/core/capture.js` | Visual identity analysis |
| `src/app/` | User interface |
| `bin/one-api.mjs` | Command line |
| `tests/core.test.mjs` | Tests |

`src/db/`, `src/app/api/health/route.ts` and `drizzle.config.json` come from the original starter and are not used by the app.
