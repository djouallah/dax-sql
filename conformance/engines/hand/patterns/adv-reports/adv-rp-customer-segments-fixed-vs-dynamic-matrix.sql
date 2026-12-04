-- Matrix Segment x Year: customers in the segment by the year's sales (dynamic) and by all-time sales (fixed).
WITH f AS (SELECT s.CustomerKey AS ck, d.Year AS y, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
alltime AS (SELECT ck, sum(amt) AS v FROM f GROUP BY ck),
rows_ AS (SELECT Segment, "Segment Order" AS so, false AS t0 FROM Segments UNION ALL SELECT NULL, NULL, true),
yrs AS (SELECT DISTINCT Year AS y, false AS t1 FROM "Date" UNION ALL SELECT NULL, true),
core AS (SELECT r.Segment, r.so, r.t0, yrs.y, yrs.t1,
   (SELECT nullif(count(*), 0) FROM (SELECT ck, sum(amt) AS v FROM f WHERE yrs.t1 OR f.y = yrs.y GROUP BY ck) cs
     WHERE EXISTS (SELECT 1 FROM Segments seg WHERE (r.t0 OR seg.Segment = r.Segment) AND cs.v >= seg."Min Sales" AND cs.v < seg."Max Sales")) AS dyn,
   (SELECT nullif(count(*), 0) FROM (SELECT DISTINCT ck FROM f WHERE yrs.t1 OR f.y = yrs.y) cs JOIN alltime a USING (ck)
     WHERE EXISTS (SELECT 1 FROM Segments seg WHERE (r.t0 OR seg.Segment = r.Segment) AND a.v >= seg."Min Sales" AND a.v < seg."Max Sales")) AS fixed
  FROM rows_ r CROSS JOIN yrs),
c2 AS (SELECT * FROM core WHERE dyn IS NOT NULL OR fixed IS NOT NULL),
sec AS (SELECT y, t1, row_number() OVER (ORDER BY t1, y) - 1 AS ix FROM (SELECT DISTINCT y, t1 FROM c2))
SELECT y, t1 FROM sec ORDER BY ix;
WITH f AS (SELECT s.CustomerKey AS ck, d.Year AS y, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
alltime AS (SELECT ck, sum(amt) AS v FROM f GROUP BY ck),
rows_ AS (SELECT Segment, "Segment Order" AS so, false AS t0 FROM Segments UNION ALL SELECT NULL, NULL, true),
yrs AS (SELECT DISTINCT Year AS y, false AS t1 FROM "Date" UNION ALL SELECT NULL, true),
core AS (SELECT r.Segment, r.so, r.t0, yrs.y, yrs.t1,
   (SELECT nullif(count(*), 0) FROM (SELECT ck, sum(amt) AS v FROM f WHERE yrs.t1 OR f.y = yrs.y GROUP BY ck) cs
     WHERE EXISTS (SELECT 1 FROM Segments seg WHERE (r.t0 OR seg.Segment = r.Segment) AND cs.v >= seg."Min Sales" AND cs.v < seg."Max Sales")) AS dyn,
   (SELECT nullif(count(*), 0) FROM (SELECT DISTINCT ck FROM f WHERE yrs.t1 OR f.y = yrs.y) cs JOIN alltime a USING (ck)
     WHERE EXISTS (SELECT 1 FROM Segments seg WHERE (r.t0 OR seg.Segment = r.Segment) AND a.v >= seg."Min Sales" AND a.v < seg."Max Sales")) AS fixed
  FROM rows_ r CROSS JOIN yrs),
c2 AS (SELECT * FROM core WHERE dyn IS NOT NULL OR fixed IS NOT NULL),
sec AS (SELECT y, t1, row_number() OVER (ORDER BY t1, y) - 1 AS ix FROM (SELECT DISTINCT y, t1 FROM c2))
SELECT c2.Segment, c2.so, c2.t0, c2.dyn, c2.fixed, sec.ix FROM c2 JOIN sec ON sec.y IS NOT DISTINCT FROM c2.y AND sec.t1 = c2.t1
ORDER BY c2.t0 DESC, c2.so, c2.Segment, sec.ix
