-- Each brand's sales on its last day with sales; TOPN 2 ascending (ties kept).
WITH d AS (SELECT p.Brand, s."Order Date" AS dt, sum(s.Quantity * s."Net Price") AS amt
           FROM Sales s JOIN Product p USING (ProductKey) GROUP BY ALL),
     l AS (SELECT Brand, arg_max(amt, dt) AS m0 FROM d GROUP BY ALL)
SELECT Brand, m0 FROM l QUALIFY rank() OVER (ORDER BY m0 ASC) <= 2
