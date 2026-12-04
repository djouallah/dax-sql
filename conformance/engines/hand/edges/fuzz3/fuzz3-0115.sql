-- country x month (each with its blank row): the customers (Customer's blank row holding keys that
-- match no customer) whose sales in the cell top 1000
WITH cs AS (SELECT DISTINCT Country FROM Country UNION SELECT NULL),
ms AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
s AS (
  SELECT co.Country, d.Month, c.CustomerKey AS ck, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
per AS (SELECT Country, Month, ck, SUM(amt) AS a FROM s GROUP BY ALL)
SELECT c.Country, m.Month,
  (SELECT NULLIF(COUNT(*), 0) FROM per p WHERE p.Country IS NOT DISTINCT FROM c.Country AND p.Month IS NOT DISTINCT FROM m.Month AND p.a > 1000) AS m0
FROM cs c, ms m
