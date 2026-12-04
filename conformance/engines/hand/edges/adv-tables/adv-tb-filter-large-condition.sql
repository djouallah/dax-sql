-- customer name by brand with quantity and margin, kept by the condition (blank: 0 / '' / false)
WITH g AS (
  SELECT c.Customer, p.Brand, SUM(s.Quantity) AS q,
         SUM(s.Quantity * s."Unit Price") - SUM(s.Quantity * s."Unit Cost") AS m
  FROM Sales s
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
  GROUP BY c.Customer, p.Brand
  HAVING q IS NOT NULL OR m IS NOT NULL
)
SELECT Customer, Brand, q, m FROM g
WHERE (coalesce(q, 0) > 10 AND m IS NOT NULL AND length(coalesce(Customer, '')) > 3)
   OR (Brand IS NULL AND coalesce(q, 0) <> 0)
   OR contains(lower(coalesce(Customer, '')), 'ö')
ORDER BY Customer COLLATE en_us NULLS FIRST, Brand COLLATE en_us NULLS FIRST
