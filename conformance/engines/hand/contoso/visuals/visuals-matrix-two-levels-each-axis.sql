-- Paris and London customers: Category > Color (rows) x Year > Quarter (columns), subtotals at every level.
WITH f AS (SELECT c.Category, p.Color, d.Year, d.Quarter, s.Amount
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
           JOIN "Date" d ON d.Date = s.OrderDate JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
           WHERE cu.City IN ('Paris', 'London')),
     core AS (SELECT Category, Color, Year, Quarter, grouping(Category) = 1 AS gtr, grouping(Color) = 1 AS dm1,
                     grouping(Year) = 1 AS gtc, grouping(Quarter) = 1 AS dm3, sum(Amount) AS sa
              FROM f GROUP BY ROLLUP (Category, Color), ROLLUP (Year, Quarter))
SELECT DISTINCT Year, gtc, Quarter, dm3 FROM core ORDER BY gtc, Year, dm3, Quarter;
WITH f AS (SELECT c.Category, p.Color, d.Year, d.Quarter, s.Amount
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
           JOIN "Date" d ON d.Date = s.OrderDate JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
           WHERE cu.City IN ('Paris', 'London')),
     core AS (SELECT Category, Color, Year, Quarter, grouping(Category) = 1 AS gtr, grouping(Color) = 1 AS dm1,
                     grouping(Year) = 1 AS gtc, grouping(Quarter) = 1 AS dm3, sum(Amount) AS sa
              FROM f GROUP BY ROLLUP (Category, Color), ROLLUP (Year, Quarter)),
     sec AS (SELECT Year, gtc, Quarter, dm3, row_number() OVER (ORDER BY gtc, Year, dm3, Quarter) - 1 AS ix
             FROM (SELECT DISTINCT Year, gtc, Quarter, dm3 FROM core))
SELECT k.Category, k.gtr, k.Color, k.dm1, k.sa, sec.ix
FROM core k JOIN sec ON sec.Year IS NOT DISTINCT FROM k.Year AND sec.gtc = k.gtc
  AND sec.Quarter IS NOT DISTINCT FROM k.Quarter AND sec.dm3 = k.dm3
ORDER BY k.gtr DESC, k.Category, k.dm1 DESC, k.Color, sec.ix
