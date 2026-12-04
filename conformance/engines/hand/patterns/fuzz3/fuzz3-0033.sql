-- TOTALYTD's CALCULATE turns the (gender, city) row into filters; the year of the last date. Per
-- category (VALUES: Category's blank row too, never counted) Sales Moving Avg 3M: the 3 months to
-- the last date, the average over their YearMonths of non-blank sales. Categories over 1000, counted.
WITH b AS (SELECT max(Date) AS mx FROM "Date"),
ytd AS (SELECT Date FROM "Date", b WHERE Date >= make_date(year(b.mx), 1, 1) AND Date <= b.mx),
l AS (SELECT max(Date) AS d FROM ytd),
per AS (SELECT dt.Date, dt.YearMonth FROM "Date" dt, l WHERE dt.Date > l.d - INTERVAL 3 MONTH AND dt.Date <= l.d),
s AS (SELECT c.Gender, c.City, sc.CategoryKey, per.YearMonth, sum(s.Quantity * s."Net Price") AS a FROM Sales s
      JOIN per ON per.Date = s."Order Date" JOIN Customer c ON c.CustomerKey = s.CustomerKey
      JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
      GROUP BY ALL),
ma AS (SELECT Gender, City, CategoryKey, avg(a) AS m FROM s GROUP BY ALL),
g AS (SELECT DISTINCT Gender FROM Customer UNION ALL SELECT NULL),
ci AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL)
SELECT g.Gender, ci.City,
  (SELECT NULLIF(count(*), 0) FROM ma WHERE ma.Gender = g.Gender AND ma.City = ci.City AND ma.m > 1000)
FROM g CROSS JOIN ci
