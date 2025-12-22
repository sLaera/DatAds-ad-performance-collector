# Ad Performance Polling Service (NestJS)

This NestJs service exposes a REST endpoint that triggers data polling for a given campaign 
and date range, handling pagination, rate limiting, validation, and persistence. 
The api works with platformA apis (facebook), but the architecture is designed to be easily extended to additional ad platforms such as Google or TikTok.

## Installation

```bash
npm install
````

---

## Running the application

```bash
npm run start
```

For development with hot reload:

```bash
npm run start:dev
```

The server will start on the default NestJS port (`http://localhost:3000`).

---

## API Usage

### Poll ad performance data

```
GET /poll-data/:source
```

**Path parameters**

* `source`: ad platform source (`facebook`)

**Query parameters**

* `campaignId` (string)
* `startDate` (ISO date)
* `endDate` (ISO date)

Example:

```
GET /poll-data/FACEBOOK?campaignId=fb_camp_123&startDate=2025-11-01&endDate=2025-11-30
```

> For demo purposes, the endpoint returns the processed data directly

![Result example.png](images/Result%20example.png)
---

## Running unit tests

```bash
npm run test
```

---

## Running end-to-end (e2e) tests
Before running the e2e tests the minTime in app.service line 36 showld be lowered
```bash
npm run test:e2e
```

---

## Project Structure (high level)

* `app.controller.ts` – HTTP API entry point
* `app.service.ts` – Core polling, processing, and persistence logic
* `mapping/` – Platform-specific DTO-to-domain mapping
* `dtos/` – Request and external API data transfer objects
* `dataModels/` – MongoDB schemas and domain models
* `utils/` – Shared utilities (e.g. API client)

---

<details>
<summary><strong>Implementation details (high-level)</strong></summary>

### Polling and rate limiting

* External API calls are executed through a dedicated `ApiClientService`.
* Rate limiting is enforced using **Bottleneck**, configured to allow a maximum of 200 calls per hour with a single concurrent request.
* Pagination is handled via a cursor (`pageCursor`) returned by the external API.

### Data mapping and validation

* Raw Facebook API responses are mapped to the internal `AdPerformance` domain model using a dedicated mapper service.
* The design allows each platform to define its own DTOs and mapping logic.

### Derived metrics computation

Before persistence, the service computes:

* CTR (`clicks / impressions`)
* CPC (`spend / clicks`)
* ROAS (`revenue / spend`)

These fields are stored together with the raw metrics to avoid recomputation at query time.

### Persistence strategy

* Data is stored in in-memory MongoDB using Mongoose.
* Bulk upsert operations (`bulkWrite`) are used for efficiency.
* Compound unique indexes ensure idempotency across different ad platforms:

    * Separate index strategies are applied depending on whether `adGroupId` exists.

### Extensibility

* The polling logic is abstracted by `AdSource`, making it straightforward to add new platforms.
* In a real-world architecture, polling and processing would likely be split into independent workers or microservices.

</details>