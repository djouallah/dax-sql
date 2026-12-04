-- Per category (with its blank row): the transition on a row of ALL(Product) (expanded: its
-- category too) replaces the category filter, so both counts are the products whose sales pass
-- 300; rows of ALL(Product) (with its blank row).
WITH pt AS (SELECT ProductKey, sum(Amount) AS a FROM Sales GROUP BY ProductKey),
cats AS (SELECT Category FROM Category UNION SELECT NULL),
g AS (SELECT cats.Category,
        (SELECT nullif(count(*), 0) FROM Product p JOIN pt USING (ProductKey) WHERE pt.a > 300) AS a,
        (SELECT nullif(count(*), 0) FROM Product p JOIN pt USING (ProductKey) WHERE pt.a > 300) AS b,
        (SELECT count(*) + 1 FROM Product) AS n
      FROM cats)
SELECT * FROM g WHERE a IS NOT NULL OR b IS NOT NULL OR n IS NOT NULL ORDER BY Category NULLS FIRST
