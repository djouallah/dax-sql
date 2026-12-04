-- Category (rows) x Year (columns), totals both ways: Sales Amount and Returned.
WITH s AS (SELECT c.Category, d.Year, grouping(c.Category) = 1 AS gtr, grouping(d.Year) = 1 AS gtc, sum(s.Amount) AS sa
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
           JOIN "Date" d ON d.Date = s.OrderDate GROUP BY CUBE (c.Category, d.Year)),
     r AS (SELECT c.Category, d.Year, grouping(c.Category) = 1 AS gtr, grouping(d.Year) = 1 AS gtc, sum(r.ReturnQty) AS rq
           FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
           JOIN "Date" d ON d.Date = r.Date GROUP BY CUBE (c.Category, d.Year)),
     core AS (SELECT coalesce(s.Category, r.Category) AS Category, coalesce(s.Year, r.Year) AS Year,
                     coalesce(s.gtr, r.gtr) AS gtr, coalesce(s.gtc, r.gtc) AS gtc, s.sa, r.rq
              FROM s FULL JOIN r ON s.Category IS NOT DISTINCT FROM r.Category AND s.Year IS NOT DISTINCT FROM r.Year
                AND s.gtr = r.gtr AND s.gtc = r.gtc)
SELECT DISTINCT Year, gtc FROM core ORDER BY gtc, Year;
WITH s AS (SELECT c.Category, d.Year, grouping(c.Category) = 1 AS gtr, grouping(d.Year) = 1 AS gtc, sum(s.Amount) AS sa
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
           JOIN "Date" d ON d.Date = s.OrderDate GROUP BY CUBE (c.Category, d.Year)),
     r AS (SELECT c.Category, d.Year, grouping(c.Category) = 1 AS gtr, grouping(d.Year) = 1 AS gtc, sum(r.ReturnQty) AS rq
           FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
           JOIN "Date" d ON d.Date = r.Date GROUP BY CUBE (c.Category, d.Year)),
     core AS (SELECT coalesce(s.Category, r.Category) AS Category, coalesce(s.Year, r.Year) AS Year,
                     coalesce(s.gtr, r.gtr) AS gtr, coalesce(s.gtc, r.gtc) AS gtc, s.sa, r.rq
              FROM s FULL JOIN r ON s.Category IS NOT DISTINCT FROM r.Category AND s.Year IS NOT DISTINCT FROM r.Year
                AND s.gtr = r.gtr AND s.gtc = r.gtc),
     sec AS (SELECT Year, gtc, row_number() OVER (ORDER BY gtc, Year) - 1 AS ix FROM (SELECT DISTINCT Year, gtc FROM core))
SELECT k.Category, k.gtr, k.sa, k.rq, sec.ix
FROM core k JOIN sec ON sec.Year IS NOT DISTINCT FROM k.Year AND sec.gtc = k.gtc
ORDER BY k.gtr DESC, k.Category, sec.ix
