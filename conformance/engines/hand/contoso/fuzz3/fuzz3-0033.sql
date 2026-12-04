-- The last quarter by descending order (the blank row sorts last): returns in it; no row when none.
WITH q AS (SELECT max(Quarter) AS q FROM "Date"),
r AS (SELECT (SELECT nullif(count(*), 0) FROM Returns x JOIN "Date" d ON d."Date" = x."Date", q WHERE d.Quarter = q.q) AS m0)
SELECT * FROM r WHERE m0 IS NOT NULL
