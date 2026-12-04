-- IF(orders > 100, 0, DIVIDE(sales, 7)) by color: no color has 100 orders, so the fixed decimal
-- quotient (4 places).
SELECT p.Color,
       CASE WHEN count(*) > 100 THEN 0 ELSE round(sum(s.Amount) / 7, 4) END::DECIMAL(19, 4)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY p.Color
