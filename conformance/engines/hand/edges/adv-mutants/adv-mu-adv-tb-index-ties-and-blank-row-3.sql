-- distinct (Brand, Product, List Price) of Product and its blank row; per brand the first by price
-- descending (blank last), then product
WITH r AS (SELECT DISTINCT Brand, Product, "List Price" AS lp FROM Product UNION SELECT NULL, NULL, NULL),
o AS (SELECT *, row_number() OVER (PARTITION BY Brand ORDER BY lp DESC NULLS LAST, Product NULLS FIRST) AS n FROM r)
SELECT Brand, Product, lp FROM o WHERE n = 1 ORDER BY Brand NULLS FIRST
