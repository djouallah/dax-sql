-- By year (with Date's blank row). plus1 (SELECTEDMEASURE() + 1) applies to Return Rate, not to the
-- measures it references.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     r AS (SELECT y.Year,
       (SELECT sum(ReturnQty) FROM Returns x JOIN "Date" d ON d.Date = x.Date WHERE d.Year IS NOT DISTINCT FROM y.Year) AS ret,
       (SELECT sum(Qty) FROM Sales x JOIN "Date" d ON d.Date = x.OrderDate WHERE d.Year IS NOT DISTINCT FROM y.Year) AS qty
     FROM years y),
     o AS (SELECT Year,
       ret / nullif(qty, 0) AS a,
       coalesce(ret / nullif(qty, 0), 0) + 1 AS b,
       coalesce(ret, 0) + 1 AS c,
       coalesce(qty, 0) + 1 AS d FROM r)
SELECT * FROM o ORDER BY Year NULLS FIRST
