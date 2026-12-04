-- Bikes role (budget and sales of Bikes only). 2024 Q1, per (ISO Year, ISO Week): the budget of the
-- week's months; each month's budget (a decimal: the division kept to 4 places) times the week's days in it over the month's days; sales
WITH d AS (SELECT * FROM "Date" WHERE Year = 2024 AND Quarter = 1),
cat AS (SELECT CategoryKey FROM Category WHERE Category = 'Bikes'),
bm AS (SELECT YearMonth, SUM(Budget) AS budget FROM Budget WHERE CategoryKey IN (SELECT * FROM cat) GROUP BY ALL),
md AS (SELECT YearMonth, count(*) AS days FROM "Date" GROUP BY ALL),
wm AS (SELECT "ISO Year" AS iy, "ISO Week" AS iw, YearMonth, count(*) AS sel FROM d GROUP BY ALL),
s AS (
  SELECT d."ISO Year" AS iy, d."ISO Week" AS iw, SUM(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  WHERE sc.CategoryKey IN (SELECT * FROM cat) GROUP BY ALL
),
b AS (
  SELECT iy, iw, SUM(bm.budget) AS budget, SUM(round(bm.budget * sel / md.days, 4)) AS alloc
  FROM wm LEFT JOIN bm USING (YearMonth) JOIN md USING (YearMonth) GROUP BY ALL
)
SELECT b.iy, b.iw, b.budget, b.alloc, s.amt FROM b LEFT JOIN s USING (iy, iw)
WHERE b.budget IS NOT NULL OR b.alloc IS NOT NULL OR s.amt IS NOT NULL
ORDER BY b.iy, b.iw
