-- every customer row (and Customer's blank row: unknown customer keys) with its twin-product
-- sales; ALLSELECTED(Customer) is all of Customer with its blank row; a customer with sales is
-- ranked among all of them (dense and skip; a blank amount ranks as 0)
WITH c AS (SELECT CustomerKey, Customer FROM Customer UNION ALL SELECT NULL, NULL),
s AS (
  SELECT CASE WHEN s.CustomerKey IN (SELECT CustomerKey FROM Customer) THEN s.CustomerKey END AS ck,
         s.Quantity, s.Quantity * s."Unit Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE p.Product IN ('Twin A', 'Twin B')
),
pc AS (SELECT ck, SUM(amt) AS amt, SUM(Quantity) AS qty FROM s GROUP BY ck),
v AS (
  SELECT c.CustomerKey, c.Customer, pc.amt, pc.qty
  FROM c LEFT JOIN pc ON pc.ck IS NOT DISTINCT FROM c.CustomerKey
)
SELECT v.CustomerKey, v.Customer, v.amt, v.qty, (SELECT COUNT(*) FROM v),
  CASE WHEN v.amt IS NOT NULL THEN 1 + (SELECT COUNT(DISTINCT COALESCE(x.amt, 0)) FROM v x WHERE COALESCE(x.amt, 0) > v.amt) END,
  CASE WHEN v.amt IS NOT NULL THEN 1 + (SELECT COUNT(*) FROM v x WHERE COALESCE(x.amt, 0) > v.amt) END
FROM v
ORDER BY v.CustomerKey NULLS FIRST, v.Customer NULLS FIRST
