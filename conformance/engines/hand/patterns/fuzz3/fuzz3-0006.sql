-- Per (Title, Color) in Sales:
-- m0: INDEX 1 of ALL(Date[Day Name]) ascending is Date's blank row, which no sale reaches: Sales USD
--     (amount times the currency's rate at its last rate date on or before the day) over no sale.
-- m1: TOTALYTD over every date: the year of the last date; average quantity.
WITH first_day AS (SELECT d FROM (SELECT DISTINCT "Day Name" AS d, Weekday AS w FROM "Date" UNION ALL SELECT NULL, NULL)
                   ORDER BY w ASC NULLS FIRST LIMIT 1),
s AS (SELECT e.Title, p.Color, s.*, d."Day Name" AS dn FROM Sales s
      JOIN Employee e ON e.EmployeeKey = s.EmployeeKey JOIN Product p ON p.ProductKey = s.ProductKey
      JOIN "Date" d ON d.Date = s."Order Date"),
r AS (SELECT s.Title, s.Color, s.Quantity * s."Net Price" * (SELECT avg(x.Rate) FROM ExchangeRate x
        WHERE x.CurrencyCode = s.CurrencyCode AND x.Date = (SELECT max(y.Date) FROM ExchangeRate y WHERE y.CurrencyCode = s.CurrencyCode AND y.Date <= s."Order Date")) AS usd
      FROM s WHERE s.dn = (SELECT d FROM first_day)),
ytd AS (SELECT make_date(year(max(Date)), 1, 1) AS lo, max(Date) AS hi FROM "Date")
SELECT k.Title, k.Color,
  (SELECT sum(usd) FROM r WHERE r.Title = k.Title AND r.Color = k.Color),
  (SELECT avg(Quantity) FROM s, ytd WHERE s.Title = k.Title AND s.Color = k.Color AND s."Order Date" BETWEEN ytd.lo AND ytd.hi)
FROM (SELECT DISTINCT Title, Color FROM s) k
