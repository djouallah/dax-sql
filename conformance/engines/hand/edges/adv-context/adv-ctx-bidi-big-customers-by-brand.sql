-- per brand: Sales filters Customer both ways; the customers reached (and Customer's blank row for
-- orphan keys) each with that brand's sales
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Brand, s.CustomerKey,
         CASE WHEN s.CustomerKey IN (SELECT CustomerKey FROM Customer) THEN s.CustomerKey END AS ck,
         s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
pc AS (SELECT Brand, ck, SUM(amt) AS amt FROM s GROUP BY Brand, ck),
m AS (
  SELECT b.Brand,
    (SELECT NULLIF(COUNT(*), 0) FROM pc WHERE pc.Brand IS NOT DISTINCT FROM b.Brand AND pc.amt > 1000) AS big,
    (SELECT AVG(amt) FROM pc WHERE pc.Brand IS NOT DISTINCT FROM b.Brand) AS avgc,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END), 0)
       FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS cust
  FROM b
)
SELECT * FROM m WHERE big IS NOT NULL OR avgc IS NOT NULL OR cust IS NOT NULL
ORDER BY Brand NULLS FIRST
