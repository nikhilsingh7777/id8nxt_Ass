# Pulse — service overview

[Open the dashboard](https://nikhilsingh7777.github.io/id8nxt_Ass/) · [View the JSON endpoint](https://nikhilsingh7777.github.io/id8nxt_Ass/api/usage.json)

Start with Search. Its error rate climbed from **0.84%** on October 17–23 to **2.70%** on October 24–30. Select **View service** to see when the increase began. The last week alone accounts for 42,156 failed requests.

## Run locally

With Node.js 20+ and npm, run the following from the project root. No install step, API keys or database are needed.

```sh
npm start
```

Open [localhost:3000](http://localhost:3000). Set `PORT` to change the port. Run `npm test` for the cleaning, aggregation and snapshot tests.

## How it works

- `data.js` reads the [original dataset](https://hiring.id8devhub.com/datasets/service-usage.json) at startup. `server.js` serves the UI and a read-only `GET /api/usage.json` endpoint with `rows` and `issues`.
- The browser filters the small snapshot locally. The service picker and inclusive dates affect the cards, chart, table and CSV. Search narrows the table only. Data quality always covers the full file.
- `public/metrics.js` sums requests and divides total errors by total requests. This gives busier services proportionate weight. Average daily p95 is the arithmetic mean of available service-day p95 readings in milliseconds. A true fleet p95 would require request-level measurements or histograms.
- The insight ranks services by percentage-point change between two consecutive equal windows of up to seven observed dates each. With fewer than 14 dates, each window uses half the dates rounded down. At least two dates are needed.
- `npm run build` copies the UI and writes the same API response into `dist/`. GitHub Pages serves this static snapshot. GitHub Actions tests and builds changes before publishing main.

## Data decisions

The source has 241 records for October 1–30, 2026. Cleaning leaves 239 service-days across eight services.

| Finding | Decision |
| --- | --- |
| Identical payments-api row on Oct 12 | Count it once. |
| Payments-API on Oct 19 conflicts with payments-api in the same region | Trim and lowercase names, then keep the first row per date, service and region. Exclude the conflicting 588,035 requests. The missing web-gateway row might be related, but the source cannot confirm that. Oct 19 totals are incomplete. |
| Missing p95 for media-resize on Oct 5 and auth-api on Oct 15 | Keep counts and cost. Exclude missing readings from latency averages. |
| Search cost of −$130.28 on Oct 9 | Treat as unknown until a credit can be confirmed. Mark the cost subtotal as partial. |
| Date and count checks | All dates were valid. Reject malformed calendar dates, negative or non-integer counts and errors exceeding requests. |

## Scope and next change

This is a historical review tool. It does not poll production services or send alerts. I would add a coverage check that suppresses comparisons when a service has missing days in either window, so a reporting gap cannot look like a change in reliability.

## Coding agent

Codex inspected the file, implemented the Node API and browser UI, wrote the tests and checked the drill-down in a browser. The implementation keeps ambiguous records visible in the audit instead of silently merging conflicting counts. Plain JavaScript keeps the project small enough to review without a build tool.
