-- per customer (name, key) and Customer's blank row (sales of unknown customers): its sales, and
-- the sales of every customer whose name sorts at or before its name in text order (a blank name
-- compares as the empty string; the blank row is at or before any name)
WITH k AS (SELECT CustomerKey, Customer FROM Customer UNION ALL SELECT NULL, NULL),
s AS (
  SELECT k.CustomerKey, k.Customer,
    (SELECT SUM(x.Quantity * x."Unit Price") FROM Sales x
     WHERE CASE WHEN k.CustomerKey IS NULL THEN x.CustomerKey IS NULL OR x.CustomerKey NOT IN (SELECT CustomerKey FROM Customer)
                ELSE x.CustomerKey = k.CustomerKey END) AS amt
  FROM k)
SELECT a.Customer, a.CustomerKey, a.amt,
  (SELECT SUM(b.amt) FROM s b
   WHERE COALESCE(b.Customer, '') COLLATE en_us <= COALESCE(a.Customer, '') COLLATE en_us) AS cum
FROM s a
ORDER BY a.Customer COLLATE en_us NULLS FIRST, a.CustomerKey NULLS FIRST
