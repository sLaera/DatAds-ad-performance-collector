# Ad Performance REST APIs (NestJS)

Polling functions are copied from part_2

## API Documentation: `GET /api/performance`

### Endpoint

```
GET /api/performance
```

### Description

Retrieves aggregated ad performance metrics (`total_impressions`, `total_clicks`, `total_spend`, `total_revenue`, `average_ctr`, `average_cpc`, `average_roas`) for a given platform, date range, and optionally campaign.

The endpoint aggregates data from the `AdPerformance` collection and computes averages from totals.


### Request Example

```
GET /api/performance?platform=facebook&date_from=2025-01-01&date_to=2025-01-31&campaign_id=fb_camp_123
```

![img.png](img.png)

### Error Handling

* **400 Bad Request**: Returned if `date_from` > `date_to`.
* Other validation errors for invalid query formats are also returned as `400` (managed by Next.js's class-validations).

### Notes

* Averages (`ctr`, `cpc`, `roas`) are computed from total sums of clicks, impressions, spend, and revenue.
* If no data matches the filters, all metrics default to `0`.
* Query parameters are optional; omitting them aggregates data across all platforms, campaigns, and dates.


## Documentation for implementing: `GET /api/top-performing` Endpoint

1. **Controller**

    * Add `GET /api/top-performing` in `ApiController`.
    * Validate query parameters with DTO (`metric` required, `order` default `"desc"`, `limit` default `10`, max `100`).
    * Forward parameters to `ApiService`.

2. **Service (`ApiService`)**

    * Build MongoDB filter for optional parameters.
    * Sort by requested `metric` and apply `limit`.
    * Return matched ads with precomputed metrics (`ctr`, `cpc`, `roas`) and pagination info.
    
    for sorting create sort Object like: 
    ``` ts
    const sort: Record<string, 1 | -1> = {};
    sort[metric] = order === 'asc' ? 1 : -1;
   ```
   
    Aggregation query:
    ``` js
   [
    { $match: match },
    {
      $project: {
        ad_id: '$adId',
        campaign_id: '$campaignId',
        platform: '$source',
        date: 1,
        impressions: 1,
        clicks: 1,
        spend: 1,
        revenue: 1,
        ctr: { $cond: [{ $gt: ['$impressions', 0] }, { $divide: ['$clicks', '$impressions'] }, 0] },
        cpc: { $cond: [{ $gt: ['$clicks', 0] }, { $divide: ['$spend', '$clicks'] }, 0] },
        roas: { $cond: [{ $gt: ['$spend', 0] }, { $divide: ['$revenue', '$spend'] }, 0] },
      },
    },
    { $sort: sort },
    { $limit: limit },
    ]
   ```

    computing the pagination object
    ``` ts
    const total = await this.adPerformanceModel.countDocuments(match);

    return {
        data: results,
        pagination: {
            limit,
            total,
        },
    };
   ```

3. **Notes**

    * Parameters validation with nestjs class-validators.



# Testing Strategy for `computePerformances` and `getTopPerformingAds`

## Overview
Both methods are part of the `ApiService` in a NestJS application using MongoDB. Testing should focus on correctness of aggregation, filtering, and edge cases.

---

## 1. `computePerformances`

**Goals:**
- Verify correct calculation of totals and averages (`ctr`, `cpc`, `roas`).
- Validate filters (`platform`, `campaignId`, `dateFrom`, `dateTo`).
- Ensure zero-division is handled correctly when clicks or impressions are zero.

**Test Cases:**
1. Aggregate metrics for multiple ads with known values and check totals and averages.
2. Filter by `platform` only.
3. Filter by `campaignId` only.
4. Filter by `dateFrom` and `dateTo`.
5. Edge case: no matching records → metrics should return `0`.
6. Edge case: clicks or impressions are zero → averages should handle division safely.

---

## 2. `getTopPerformingAds`

**Goals:**
- Verify correct sorting by specified metric (`ctr`, `cpc`, `roas`, `clicks`, `revenue`).
- Ensure optional filters (`platform`, `dateFrom`, `dateTo`) are applied.
- Check that `limit` is respected and pagination info is correct.

**Test Cases:**
1. Sort by each metric in ascending and descending order.
2. Filter by `platform` and/or date range.
3. Limit results and verify count matches requested `limit`.
4. Edge case: no matching records → return empty array with correct pagination.
5. Ensure precomputed metrics are used if present.

---

## Database Details

- Use `beforeEach` to populate the in-memory database with test data.
- Use `afterEach` to clear the database.