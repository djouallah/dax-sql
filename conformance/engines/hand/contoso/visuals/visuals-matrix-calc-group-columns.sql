-- Time Calc items Current, YTD, PY over Year > Quarter with subtotals. Every grouping is a date range [mn, mx]:
-- Current its sales, YTD Jan 1 of mx's year to mx, PY the range's dates a year back.
WITH tc(Name, Ordinal) AS (VALUES ('Current', 0), ('YTD', 1), ('PY', 2), ('YOY', 3), ('Name', 4), ('Tenfold', 5)),
     sel AS (SELECT * FROM tc WHERE Name IN ('Current', 'YTD', 'PY')),
     g AS (SELECT Year, Quarter, grouping(Year) = 1 AS gt, grouping(Quarter) = 1 AS dm1, min(Date) AS mn, max(Date) AS mx
           FROM "Date" GROUP BY ROLLUP (Year, Quarter)),
     core AS (SELECT g.Year, g.Quarter, g.gt, g.dm1, sel.Ordinal, sel.Name,
                CASE sel.Name
                  WHEN 'Current' THEN (SELECT sum(Amount) FROM Sales WHERE OrderDate BETWEEN g.mn AND g.mx)
                  WHEN 'YTD' THEN (SELECT sum(Amount) FROM Sales WHERE OrderDate BETWEEN make_date(year(g.mx), 1, 1) AND g.mx)
                  ELSE (SELECT sum(Amount) FROM Sales WHERE OrderDate IN
                          (SELECT CAST(Date - INTERVAL 1 YEAR AS DATE) FROM "Date" WHERE Date BETWEEN g.mn AND g.mx))
                END AS sa
              FROM g, sel)
SELECT DISTINCT Ordinal, Name FROM core WHERE sa IS NOT NULL ORDER BY Ordinal, Name;
WITH tc(Name, Ordinal) AS (VALUES ('Current', 0), ('YTD', 1), ('PY', 2), ('YOY', 3), ('Name', 4), ('Tenfold', 5)),
     sel AS (SELECT * FROM tc WHERE Name IN ('Current', 'YTD', 'PY')),
     g AS (SELECT Year, Quarter, grouping(Year) = 1 AS gt, grouping(Quarter) = 1 AS dm1, min(Date) AS mn, max(Date) AS mx
           FROM "Date" GROUP BY ROLLUP (Year, Quarter)),
     core AS (SELECT g.Year, g.Quarter, g.gt, g.dm1, sel.Ordinal, sel.Name,
                CASE sel.Name
                  WHEN 'Current' THEN (SELECT sum(Amount) FROM Sales WHERE OrderDate BETWEEN g.mn AND g.mx)
                  WHEN 'YTD' THEN (SELECT sum(Amount) FROM Sales WHERE OrderDate BETWEEN make_date(year(g.mx), 1, 1) AND g.mx)
                  ELSE (SELECT sum(Amount) FROM Sales WHERE OrderDate IN
                          (SELECT CAST(Date - INTERVAL 1 YEAR AS DATE) FROM "Date" WHERE Date BETWEEN g.mn AND g.mx))
                END AS sa
              FROM g, sel),
     k AS (SELECT * FROM core WHERE sa IS NOT NULL),
     sec AS (SELECT Ordinal, Name, row_number() OVER (ORDER BY Ordinal, Name) - 1 AS ix FROM (SELECT DISTINCT Ordinal, Name FROM k))
SELECT k.Year, k.gt, k.Quarter, k.dm1, k.sa, sec.ix
FROM k JOIN sec ON sec.Ordinal = k.Ordinal AND sec.Name = k.Name
ORDER BY k.gt DESC, k.Year, k.dm1 DESC, k.Quarter, sec.ix
