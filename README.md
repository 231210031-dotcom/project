# Hotel Rate Comparator

A TypeScript React app and Express API that use Temporal to fetch hotel rates from two suppliers in parallel, retry transient failures, and return the lowest available rate.

## Requirements

- Node.js 20+
- A Temporal server. For local development, run the Temporal CLI development server with `temporal server start-dev` (default address `localhost:7233`).

## Setup

```sh
npm install
npm run dev
```

In another terminal, start the worker:

```sh
npm run worker
```

The API listens on `http://localhost:4000`, and Vite serves the UI at `http://localhost:5173`. The frontend proxies `/api` and `/supplierA`, `/supplierB` to the API. The API starts the `hotel-search` workflow and waits for its result. Configure `TEMPORAL_ADDRESS` and `PORT` to override defaults.

To build and run the scenario tests:

```sh
npm run build
npm test
```

## Supplier simulation

`GET /supplierA/hotels` and `GET /supplierB/hotels` accept `city`, `checkIn`, and `checkOut`. Set `SUPPLIER_A_MODE` or `SUPPLIER_B_MODE` to `normal`, `slow`, `empty`, or `error`; set the matching `SUPPLIER_A_DELAY_MS` or `SUPPLIER_B_DELAY_MS` to tune delay. `slow` delays longer than the activity attempt timeout. These endpoints are development mocks, not real inventory APIs.

## Workflow behavior and assumptions

- Both supplier activities begin concurrently. Each attempt has a 2 second start-to-close limit and a 3-attempt retry policy, with a 5 second schedule-to-close cap. A supplier that exhausts its budget is treated as unavailable while the other result is considered.
- If both suppliers return hotels, the lowest price wins; ties deterministically prefer Supplier A. One empty or failed supplier does not prevent returning the other supplier's rates. Two empty responses produce `No hotels found`; two failures produce a clear availability error.
- The workflow selects the lowest priced hotel across returned lists. Currency and date-range validation are intentionally minimal for this mock.
- Client disconnect cancels the workflow, which propagates cancellation to in-flight activities.
- This demo does not include authentication, a persistent database, real supplier credentials, or deployment configuration.

## Tests

Tests cover supplier result selection, empty and failed suppliers, retries, activity timeouts, and cancellation using Temporal's in-memory test environment.
