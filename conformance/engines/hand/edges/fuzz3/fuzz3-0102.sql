-- per store x product name x quarter (each with its blank row): m0 (the largest discount never tops
-- 1000) the average sales per customer (keys of the context's sales, the blank row's too) over order
-- dates 1999-01-01..2024-07-14, the quarter dropped by the filter on 'Date'[Date]; m1 the lines
WITH stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
prods AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
qs AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
s AS (
  SELECT st.Store, p.Product, d.Quarter, c.CustomerKey AS ck, s."Order Date" AS od, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" d ON d."Date" = s."Order Date" LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
apc AS (
  SELECT Store, Product, AVG(a) AS v FROM (
    SELECT Store, Product, ck, SUM(amt) AS a FROM s
    WHERE od IN (SELECT "Date" FROM "Date" WHERE "Date" BETWEEN DATE '1999-01-01' AND DATE '2024-07-14')
    GROUP BY ALL) GROUP BY ALL
),
lines AS (SELECT Store, Product, Quarter, COUNT(*) AS n FROM s GROUP BY ALL),
m AS (
  SELECT a.Store, p.Product, q.Quarter,
    (SELECT v FROM apc WHERE apc.Store IS NOT DISTINCT FROM a.Store AND apc.Product IS NOT DISTINCT FROM p.Product) AS m0,
    (SELECT n FROM lines l WHERE l.Store IS NOT DISTINCT FROM a.Store AND l.Product IS NOT DISTINCT FROM p.Product
       AND l.Quarter IS NOT DISTINCT FROM q.Quarter) AS m1
  FROM stores a, prods p, qs q
)
SELECT * FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL
