-- 2023, by subcategory: customers, and the .EXC and .INC medians of each customer's sales over
-- every customer (the Customer blank row too). A customer without sales is blank: it counts in N,
-- sorts first as 0, and a percentile between two blanks is blank.
WITH s AS (
  SELECT p.SubcategoryKey, s.CustomerKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2023),
sub AS (SELECT SubcategoryKey, Subcategory FROM Subcategory UNION ALL SELECT NULL, NULL),
cust AS (SELECT CustomerKey FROM Customer UNION ALL SELECT NULL),
v AS (
  SELECT b.SubcategoryKey, b.Subcategory, c.CustomerKey,
    (SELECT SUM(amt) FROM s WHERE s.SubcategoryKey IS NOT DISTINCT FROM b.SubcategoryKey AND s.CustomerKey IS NOT DISTINCT FROM c.CustomerKey) AS x
  FROM sub b, cust c),
q AS (SELECT SubcategoryKey, Subcategory, count(*) AS n, list(x ORDER BY x NULLS FIRST) AS xs FROM v GROUP BY ALL),
r AS (SELECT *, 0.5 * (n + 1) AS re, 0.5 * (n - 1) + 1 AS ri FROM q),
m AS (
  SELECT r.Subcategory,
    (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM s WHERE s.SubcategoryKey IS NOT DISTINCT FROM r.SubcategoryKey) AS customers,
    CASE WHEN xs[CAST(floor(re) AS INT)] IS NULL AND (re = floor(re) OR xs[CAST(floor(re) AS INT) + 1] IS NULL) THEN NULL
      ELSE coalesce(xs[CAST(floor(re) AS INT)], 0) + (re - floor(re)) * (coalesce(xs[CAST(floor(re) AS INT) + 1], 0) - coalesce(xs[CAST(floor(re) AS INT)], 0)) END AS exc,
    CASE WHEN xs[CAST(floor(ri) AS INT)] IS NULL AND (ri = floor(ri) OR xs[CAST(floor(ri) AS INT) + 1] IS NULL) THEN NULL
      ELSE coalesce(xs[CAST(floor(ri) AS INT)], 0) + (ri - floor(ri)) * (coalesce(xs[CAST(floor(ri) AS INT) + 1], 0) - coalesce(xs[CAST(floor(ri) AS INT)], 0)) END AS inc
  FROM r)
SELECT * FROM m WHERE customers IS NOT NULL OR exc IS NOT NULL OR inc IS NOT NULL
ORDER BY Subcategory NULLS FIRST
