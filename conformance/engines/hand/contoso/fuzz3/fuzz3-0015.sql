-- Category by month (blank rows too). CALCULATE transitions every row context, the outer category
-- and month too: per name (Product's blank row too), the prices (blank too) of most quantity in
-- that category and month, any name; ties all kept by TOPN (all of them when none sold).
WITH k AS (SELECT DISTINCT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL),
pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
q AS (SELECT k.Category, m.Month, pr.Price,
             (SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
               WHERE p.Price = pr.Price AND p.CategoryKey = k.CategoryKey AND d.Month = m.Month) AS qty
      FROM k, m, pr),
t AS (SELECT Category, Month, count(*) AS tops FROM (SELECT * FROM q
      QUALIFY rank() OVER (PARTITION BY Category, Month ORDER BY qty DESC NULLS LAST) = 1) GROUP BY ALL),
n AS (SELECT count(*) AS c FROM (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL))
SELECT k.Category, m.Month, n.c * t.tops FROM k CROSS JOIN m CROSS JOIN n
JOIN t ON t.Category IS NOT DISTINCT FROM k.Category AND t.Month IS NOT DISTINCT FROM m.Month
