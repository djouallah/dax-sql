WITH a AS (SELECT * FROM "Date" WHERE "Date" = DATE '2025-01-02')
SELECT
  (SELECT string_agg(strftime(d."Date", '%Y-%m-%d'), ',' ORDER BY d."Date") FROM "Date" d, a WHERE d."Week" = a."Week" AND d."Date" <= a."Date") AS wtd_dates,
  (SELECT string_agg(strftime(d."Date", '%Y-%m-%d'), ',' ORDER BY d."Date") FROM "Date" d, a WHERE d."Month" = a."Month" AND d."Date" <= a."Date") AS mtd_dates,
  (SELECT COUNT(*) FROM "Date" d, a WHERE d."Week Year" = a."Week Year" AND d."Date" <= a."Date") AS ytd_count
