-- The two years (of Date's, with its blank row) of largest margin, ties by year.
WITH y AS (SELECT Year FROM "Date" UNION SELECT NULL),
     m AS (SELECT d.Year, sum(s.Quantity * s."Net Price") - sum(s.Quantity * s."Unit Cost") AS mg
           FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY 1)
SELECT y.Year, m.mg FROM y LEFT JOIN m ON m.Year = y.Year
ORDER BY m.mg DESC NULLS LAST, y.Year ASC NULLS FIRST LIMIT 2
