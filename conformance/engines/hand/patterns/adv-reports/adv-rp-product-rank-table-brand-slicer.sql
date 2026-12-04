-- Contoso and Litware products (and a total): the product's sales rank (descending, skip) among the
-- brands' products, unsold ones too (ranked last), sales and margin %; the rank is blank on the total.
WITH ps AS (
  SELECT p.Product AS prod, SUM(s.Quantity * s."Net Price") AS amt, SUM(s.Quantity * s."Unit Cost") AS cost
  FROM Product p LEFT JOIN Sales s ON s.ProductKey = p.ProductKey
  WHERE p.Brand IN ('Contoso', 'Litware') GROUP BY p.Product
)
SELECT prod, rt, rnk, amt, mp FROM (
  SELECT a.prod, FALSE AS rt, 1 + (SELECT COUNT(*) FROM ps b WHERE coalesce(b.amt, 0) > coalesce(a.amt, 0)) AS rnk,
         a.amt, (a.amt - a.cost) / NULLIF(a.amt, 0) AS mp
  FROM ps a
  UNION ALL SELECT NULL, TRUE, NULL, SUM(amt), (SUM(amt) - SUM(cost)) / NULLIF(SUM(amt), 0) FROM ps
) WHERE rnk IS NOT NULL OR amt IS NOT NULL OR mp IS NOT NULL
ORDER BY rt DESC, rnk, prod
