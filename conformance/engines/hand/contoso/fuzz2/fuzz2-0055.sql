-- Per price: the black products' smallest amount in an empty date range (blank) over the returns'
-- average per quarter; blank for every price, no rows.
WITH pr AS (SELECT DISTINCT Price FROM Product),
r AS (SELECT pr.Price,
        (SELECT min(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
          WHERE p.Price = pr.Price AND p.Color = 'Black' AND s.OrderDate BETWEEN DATE '2024-11-15' AND DATE '2024-03-07') AS num,
        (SELECT count(*) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey WHERE p.Price = pr.Price) AS den
      FROM pr),
k AS (SELECT Price, CASE WHEN den <> 0 THEN num / den END AS m0 FROM r)
SELECT Price, m0 FROM k WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 4
