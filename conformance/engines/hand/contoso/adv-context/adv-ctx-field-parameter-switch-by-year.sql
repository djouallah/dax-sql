-- Field parameter rows crossed with Date[Year] (and its blank row): order 0 sales, 1 quantity,
-- 2 distinct colors (Year does not filter Product; DISTINCTCOUNT does not count the blank row).
WITH f(Fields, ord) AS (VALUES ('Sales', 0), ('Quantity', 1), ('Color', 2)),
y AS (SELECT DISTINCT "Year" FROM "Date" UNION SELECT NULL),
s AS (SELECT d."Year", s.Amount, s.Qty FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
m AS (
  SELECT f.Fields, y."Year",
    CASE f.ord
      WHEN 0 THEN (SELECT SUM(Amount) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year")
      WHEN 1 THEN (SELECT SUM(Qty) FROM s WHERE s."Year" IS NOT DISTINCT FROM y."Year")
      WHEN 2 THEN (SELECT COUNT(DISTINCT Color) FROM Product)
    END AS v
  FROM f, y)
SELECT * FROM m WHERE v IS NOT NULL ORDER BY Fields, "Year" NULLS FIRST
