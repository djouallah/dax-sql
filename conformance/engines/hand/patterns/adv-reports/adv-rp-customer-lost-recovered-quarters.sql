-- Year > Quarter with subtotals: customers lost after 90 days, recovered, repeat, customers to date.
WITH per AS (
  SELECT Year, Quarter, grouping(Year) = 1 AS t0, grouping(Quarter) = 1 AS t1, min("Date") AS mind, max("Date") AS maxd
  FROM "Date" GROUP BY ROLLUP (Year, Quarter)),
s AS (SELECT CustomerKey AS ck, "Order Date" AS od, "Order Number" AS o FROM Sales),
g AS (
  SELECT per.*,
    (SELECT nullif(count(*), 0) FROM (SELECT ck, max(od) AS lo FROM s WHERE od <= per.maxd GROUP BY ck) x
      WHERE x.lo + 90 >= per.mind AND x.lo + 90 <= per.maxd) AS lost,
    (SELECT nullif(count(*), 0) FROM (
       SELECT ck, min(od) AS fi, (SELECT max(od) FROM s s2 WHERE s2.ck = s1.ck AND s2.od < per.mind) AS prev
       FROM s s1 WHERE od BETWEEN per.mind AND per.maxd GROUP BY ck) x
      WHERE prev IS NOT NULL AND date_diff('day', prev, fi) > 90) AS rec,
    (SELECT nullif(count(*), 0) FROM (SELECT ck FROM s WHERE od BETWEEN per.mind AND per.maxd GROUP BY ck
      HAVING count(DISTINCT o) > 1)) AS rep,
    (SELECT nullif(count(DISTINCT ck), 0) FROM s WHERE od <= per.maxd) AS todate
  FROM per)
SELECT Year, Quarter, t0, t1, lost, rec, rep, todate FROM g
WHERE lost IS NOT NULL OR rec IS NOT NULL OR rep IS NOT NULL OR todate IS NOT NULL
ORDER BY t0 DESC, Year, t1 DESC, Quarter
