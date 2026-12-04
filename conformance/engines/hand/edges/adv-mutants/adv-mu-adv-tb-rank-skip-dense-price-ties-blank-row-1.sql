-- (ProductKey, List Price) of Product and its blank row: rank by price ascending, skip with the
-- blank last, dense with the blank first
WITH r AS (SELECT ProductKey, "List Price" AS lp FROM Product UNION ALL SELECT NULL, NULL)
SELECT ProductKey, lp,
  rank() OVER (ORDER BY lp ASC NULLS LAST) AS skip,
  dense_rank() OVER (ORDER BY lp ASC NULLS FIRST) AS dense
FROM r
ORDER BY skip, ProductKey NULLS FIRST
