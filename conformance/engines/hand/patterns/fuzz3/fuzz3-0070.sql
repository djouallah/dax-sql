-- Brand IN {...} replaces the brand's filter and Product does not filter Date: for every brand
-- (and the blank row), the distinct months of PARALLELPERIOD(all dates, -4, MONTH): whole months
-- from the first date's month - 4 to the last date's month - 4. TOPN 3 keeps the ties.
WITH b AS (SELECT DISTINCT Brand FROM Product UNION ALL SELECT NULL),
     r AS (SELECT date_trunc('month', min("Date")) - INTERVAL 4 MONTH AS lo,
                  date_trunc('month', max("Date")) - INTERVAL 3 MONTH AS hi FROM "Date"),
     v AS (SELECT count(DISTINCT d.Month) AS m0 FROM "Date" d, r WHERE d."Date" >= r.lo AND d."Date" < r.hi)
SELECT b.Brand, v.m0 FROM b, v
