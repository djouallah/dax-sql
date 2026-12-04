-- per product brand (Product's blank row joins the NULL brand: unknown product keys); the brand's
-- lines filter Customer both ways: the customers reached (COUNTROWS(Customer) leaves out the
-- blank row, VALUES of its key holds it for unknown keys)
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
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS lines,
    (SELECT NULLIF(COUNT(ck), 0) FROM pc WHERE pc.Brand IS NOT DISTINCT FROM b.Brand) AS crows,
    (SELECT NULLIF(COUNT(*), 0) FROM pc WHERE pc.Brand IS NOT DISTINCT FROM b.Brand) AS ckeys,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END), 0)
       FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS cust,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS custnb,
    (SELECT AVG(amt) FROM pc WHERE pc.Brand IS NOT DISTINCT FROM b.Brand) AS avgc
  FROM b
)
SELECT * FROM m
WHERE COALESCE(lines, crows, ckeys, cust, custnb, avgc) IS NOT NULL
ORDER BY Brand NULLS FIRST
