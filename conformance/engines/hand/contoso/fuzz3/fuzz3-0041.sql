-- Per product name (blank row included): ROUND(IF(no customer sales, 0, MAX(Sales[Amount])), 2) divided by
-- the big orders (amount > 100) of the first month of ALL(Date[Month]) (blank first); top 5 by it desc, name asc.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
months AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
pick AS (SELECT "Month" FROM months ORDER BY "Month" ASC NULLS FIRST LIMIT 1),
r AS (
  SELECT n.Name,
    (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name IS NOT DISTINCT FROM n.Name) AS sa,
    (SELECT max(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name IS NOT DISTINCT FROM n.Name) AS mx,
    (SELECT NULLIF(count(*), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d."Date" = s.OrderDate
      WHERE p.Name IS NOT DISTINCT FROM n.Name AND d."Month" IS NOT DISTINCT FROM (SELECT "Month" FROM pick) AND s.Amount > 100) AS bo
  FROM names n),
v AS (SELECT Name, CASE WHEN abs(bo) IS NULL OR bo = 0 THEN NULL ELSE round(CASE WHEN sa IS NULL THEN 0 ELSE mx END, 2) / abs(bo) END AS m0 FROM r)
SELECT Name, m0 FROM v ORDER BY m0 DESC NULLS LAST, Name ASC NULLS FIRST LIMIT 5
