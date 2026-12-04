-- quarters with Date's blank row (blank first in both orders): the previous quarter's sales by
-- name, the next one's by number
WITH q AS (SELECT DISTINCT "Quarter Name" AS qn, Quarter AS q FROM (SELECT "Quarter Name", Quarter FROM "Date" UNION ALL SELECT NULL, NULL)),
s AS (SELECT d.Quarter AS q, SUM(s.Amount) AS sales FROM Sales s JOIN "Date" d ON d."Date" = s."Date" GROUP BY d.Quarter),
r AS (
  SELECT q.qn, q.q, s.sales,
    lag(q.q) OVER (ORDER BY q.qn IS NOT NULL, lower(q.qn), q.q) AS pq,
    lag(q.q IS NULL) OVER (ORDER BY q.qn IS NOT NULL, lower(q.qn), q.q) AS pblank,
    lead(q.q) OVER (ORDER BY q.q IS NOT NULL, q.q, lower(q.qn)) AS nq
  FROM q LEFT JOIN s ON s.q IS NOT DISTINCT FROM q.q
)
SELECT r.qn, r.q, r.sales,
  (SELECT sales FROM s WHERE s.q = r.pq),
  (SELECT sales FROM s WHERE s.q = r.nq)
FROM r
WHERE r.sales IS NOT NULL OR (SELECT sales FROM s WHERE s.q = r.pq) IS NOT NULL OR (SELECT sales FROM s WHERE s.q = r.nq) IS NOT NULL
ORDER BY r.q IS NOT NULL, r.q
