-- Per year (with the Date blank row): the year's share of its sales by category, all categories
-- together (the year is kept: 1 when it has sales); the smallest quantity of all sales (no context
-- transition) twice, plus the year's quantity (blank adds nothing).
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
     ys AS (SELECT d."Year", sum(s.Amount) AS amt, sum(s.Qty) AS qty FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY d."Year")
SELECT y."Year", abs(CASE WHEN ys.amt <> 0 THEN ys.amt / ys.amt END),
  (SELECT min(Qty) FROM Sales) * 2 + coalesce(ys.qty, 0)
FROM years y LEFT JOIN ys ON ys."Year" = y."Year"
