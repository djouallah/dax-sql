-- Per category (with its blank row, which reaches Product's blank row: a blank color): its
-- colors (the variable), all colors (with Product's blank row), the sales of its colors over
-- every category (twice).
WITH f AS (SELECT s.Amount, p.Color FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
cc AS (SELECT cats.Category, p.Color FROM cats JOIN Product p ON p.CategoryKey = cats.CategoryKey
       UNION ALL SELECT NULL, p.Color FROM Product p WHERE p.CategoryKey NOT IN (SELECT CategoryKey FROM Category)
       UNION ALL SELECT NULL, NULL),
g AS (SELECT cats.Category,
        (SELECT nullif(count(*), 0) FROM (SELECT DISTINCT Color FROM cc WHERE cc.Category IS NOT DISTINCT FROM cats.Category)) AS a,
        (SELECT count(*) FROM (SELECT Color FROM Product UNION SELECT NULL)) AS b,
        (SELECT sum(Amount) FROM f WHERE Color IN (SELECT Color FROM cc WHERE cc.Category IS NOT DISTINCT FROM cats.Category)) AS c,
        (SELECT sum(Amount) FROM f WHERE Color IN (SELECT Color FROM cc WHERE cc.Category IS NOT DISTINCT FROM cats.Category)) AS d
      FROM cats)
SELECT * FROM g WHERE a IS NOT NULL OR b IS NOT NULL OR c IS NOT NULL OR d IS NOT NULL ORDER BY Category NULLS FIRST
