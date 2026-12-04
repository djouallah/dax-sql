-- Per price: orders plus red sales of that price; the top one.
WITH pr AS (SELECT DISTINCT Price FROM Product),
r AS (
  SELECT pr.Price,
         CASE WHEN o.n IS NULL AND rs.v IS NULL THEN NULL ELSE coalesce(o.n, 0) + coalesce(rs.v, 0) END AS m0
  FROM pr
  LEFT JOIN (SELECT p.Price, count(*) AS n FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Price) o ON o.Price = pr.Price
  LEFT JOIN (SELECT p.Price, sum(s.Amount) AS v FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red' GROUP BY p.Price) rs ON rs.Price = pr.Price)
SELECT Price, m0 FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 1
