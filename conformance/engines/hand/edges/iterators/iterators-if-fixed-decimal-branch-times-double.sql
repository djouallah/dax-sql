-- By 'Date'[Year] (with its blank row): the year's least target where it has sales lines, else its
-- Sales Amount, times 1.2345678: the fixed-decimal branch keeps its type (4 places), the double
-- branch stays a double; blank cells dropped.
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
v AS (
  SELECT y.Year,
    (SELECT COUNT(*) FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date" WHERE d.Year IS NOT DISTINCT FROM y.Year) AS lines,
    (SELECT MIN(t.Target) FROM Target t LEFT JOIN "Date" d ON d."Date" = t."Date" WHERE d.Year IS NOT DISTINCT FROM y.Year) AS mt,
    (SELECT SUM(x.Quantity * x."Unit Price") FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date" WHERE d.Year IS NOT DISTINCT FROM y.Year) AS amt
  FROM y),
r AS (SELECT Year, CASE WHEN lines > 0 THEN CAST(mt * 1.2345678 AS DECIMAL(18, 4)) ELSE amt * 1.2345678 END AS v FROM v)
SELECT * FROM r WHERE v IS NOT NULL
