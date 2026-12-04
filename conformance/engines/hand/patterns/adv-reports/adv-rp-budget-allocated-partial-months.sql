-- Budget page, dates 2024-03-10 to 2024-04-20 by Category with a total row.
WITH sel AS (SELECT * FROM "Date" WHERE "Date" >= DATE '2024-03-10' AND "Date" < DATE '2024-04-21'),
months AS (SELECT YearMonth, count(*) AS dsel,
                  (SELECT count(*) FROM "Date" d WHERE d.YearMonth = sel.YearMonth) AS dmonth
           FROM sel GROUP BY YearMonth),
b AS (SELECT cat.Category, b.YearMonth, b.Budget FROM Budget b JOIN Category cat USING (CategoryKey)
      WHERE b.YearMonth IN (SELECT YearMonth FROM months)),
alloc AS (SELECT b.Category, m.YearMonth, round(sum(b.Budget)::DECIMAL(38,4) * m.dsel / m.dmonth, 4)::DECIMAL(38,4) AS a
          FROM b JOIN months m USING (YearMonth) GROUP BY b.Category, m.YearMonth, m.dsel, m.dmonth),
valid AS (SELECT (SELECT count(*) FROM sel) = (SELECT count(*) FROM "Date" WHERE YearMonth IN (SELECT YearMonth FROM months)) AS ok),
s AS (SELECT cat.Category, s.Quantity * s."Net Price" AS amt FROM Sales s JOIN sel ON sel."Date" = s."Order Date"
      JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
cats AS (SELECT Category AS c, false AS t FROM Category UNION ALL SELECT NULL, true),
g AS (SELECT c, t,
        (SELECT sum(a) FROM alloc WHERE t OR alloc.Category = c) AS alloc,
        (SELECT sum(Budget) FROM b WHERE t OR b.Category = c) AS bud,
        (SELECT sum(amt) FROM s WHERE t OR s.Category = c) AS sales
      FROM cats)
SELECT c, t, alloc, CASE WHEN (SELECT ok FROM valid) THEN bud END, bud, sales FROM g
WHERE alloc IS NOT NULL OR bud IS NOT NULL OR sales IS NOT NULL
ORDER BY t DESC, c
