-- running totals over (Color, Color Order) incl. Product's blank row; a row kept when any value is non-blank
WITH c AS (SELECT DISTINCT Color, "Color Order" AS o FROM (SELECT Color, "Color Order" FROM Product UNION ALL SELECT NULL, NULL)),
v AS (SELECT c.Color, c.o, (SELECT SUM(s.Amount) FROM Sales s JOIN Product p USING (ProductKey)
  WHERE p.Color IS NOT DISTINCT FROM c.Color AND p."Color Order" IS NOT DISTINCT FROM c.o) AS sales FROM c),
r AS (SELECT *,
  SUM(sales) OVER (ORDER BY o IS NOT NULL, o, Color IS NOT NULL, lower(Color) ROWS UNBOUNDED PRECEDING) AS by_o,
  SUM(sales) OVER (ORDER BY Color IS NOT NULL, lower(Color), o IS NOT NULL, o ROWS UNBOUNDED PRECEDING) AS by_c FROM v)
SELECT Color, o, sales, by_o, by_c FROM r
WHERE sales IS NOT NULL OR by_o IS NOT NULL OR by_c IS NOT NULL
ORDER BY o IS NOT NULL, o, Color IS NOT NULL, lower(Color)
