-- 2024, by category: products, products sold, PERCENTILEX.INC at 0, 0.1, 0.5 of each product's
-- sales (an unsold product is blank: counts in N, sorts first as 0, and a percentile between two
-- blanks is blank), and the smallest non-blank sales.
WITH s AS (
  SELECT s.ProductKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2024),
pr AS (SELECT p.ProductKey, sc.CategoryKey FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey),
c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
v AS (
  SELECT c.Category, pr.ProductKey, (SELECT SUM(amt) FROM s WHERE s.ProductKey = pr.ProductKey) AS x
  FROM c JOIN pr ON pr.CategoryKey IS NOT DISTINCT FROM c.CategoryKey),
q AS (SELECT Category, count(*) AS n, list(x ORDER BY x NULLS FIRST) AS xs, count(x) AS sold, min(x) AS mn FROM v GROUP BY ALL),
k AS (SELECT q.*, t.k, t.k * (n - 1) + 1 AS ri FROM q, (VALUES (0.0), (0.1), (0.5)) t(k)),
p AS (
  SELECT Category, k,
    CASE WHEN xs[CAST(floor(ri) AS INT)] IS NULL AND (ri = floor(ri) OR xs[CAST(floor(ri) AS INT) + 1] IS NULL) THEN NULL
      ELSE coalesce(xs[CAST(floor(ri) AS INT)], 0) + (ri - floor(ri)) * (coalesce(xs[CAST(floor(ri) AS INT) + 1], 0) - coalesce(xs[CAST(floor(ri) AS INT)], 0)) END AS v
  FROM k)
SELECT q.Category, q.n, NULLIF(q.sold, 0),
  (SELECT v FROM p WHERE p.Category = q.Category AND k = 0.0),
  (SELECT v FROM p WHERE p.Category = q.Category AND k = 0.1),
  (SELECT v FROM p WHERE p.Category = q.Category AND k = 0.5),
  q.mn
FROM q ORDER BY q.Category
