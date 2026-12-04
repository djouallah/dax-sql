-- no context transition: HASONEVALUE('Date'[Weekend]) sees no filter (several values), so the IF is
-- blank, never > 100: m0 counts no segment, blank, on every region (and the blank row). TOPN(3) by
-- m0 DESC then Region ASC (blank first).
WITH rg AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL),
one AS (SELECT count(DISTINCT coalesce(CAST(Weekend AS VARCHAR), '')) = 1 AS has_one FROM (SELECT Weekend FROM "Date" UNION ALL SELECT NULL)),
segs AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
m AS (
  SELECT (SELECT nullif(count(*), 0) FROM segs, one
          WHERE CASE WHEN one.has_one THEN (SELECT count(*) FROM Customer) END > 100) AS m0
)
SELECT rg.Region, m.m0 FROM rg, m
QUALIFY rank() OVER (ORDER BY coalesce(m.m0, 0) DESC, rg.Region ASC NULLS FIRST) <= 3
