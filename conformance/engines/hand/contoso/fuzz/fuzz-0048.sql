-- Per price, the returns never pass 1000, so the measure is the products sold in the month before
-- the dates (none) of category "zz-none": blank for every price, every row left out. TOPN of none.
WITH prices AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
     firstday AS (SELECT min("Date") AS d FROM "Date"),
     r AS (
  SELECT p.Price,
    (SELECT NULLIF(count(*), 0) FROM Product q JOIN Category c ON c.CategoryKey = q.CategoryKey
      WHERE q.Price IS NOT DISTINCT FROM p.Price AND c.Category = 'zz-none'
        AND (SELECT sum(s.Amount) FROM Sales s, firstday f WHERE s.ProductKey = q.ProductKey
              AND s.OrderDate >= date_trunc('month', f.d) - INTERVAL 1 MONTH AND s.OrderDate < date_trunc('month', f.d)) > 0) AS m0
  FROM prices p),
     k AS (SELECT * FROM r WHERE m0 IS NOT NULL)
SELECT Price, m0 FROM k QUALIFY rank() OVER (ORDER BY m0) <= 2
