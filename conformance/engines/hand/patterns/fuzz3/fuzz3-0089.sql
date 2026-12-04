-- Every title (and Employee's blank row). SELECTEDVALUE(Subcategory) sees no subcategory (a row
-- context only): blank, never "Helmets", so [Sales ISO Week PY]: the title's sales in the ISO year
-- before the Date table's last ISO year, over every ISO week (VALUES(ISO Week) unfiltered).
WITH t AS (SELECT Title FROM Employee UNION SELECT NULL),
     sel AS (SELECT CASE WHEN count(*) = 1 THEN min(Subcategory) END AS s FROM Subcategory),
     y AS (SELECT max("ISO Year") AS y FROM "Date"),
     a AS (SELECT e.Title, sum(s.Quantity * s."Net Price") AS amt
           FROM Sales s JOIN Employee e USING (EmployeeKey) JOIN "Date" d ON d."Date" = s."Order Date", y
           WHERE d."ISO Year" = y.y - 1 AND d."ISO Week" IN (SELECT "ISO Week" FROM "Date") GROUP BY 1)
SELECT t.Title, CASE WHEN sel.s IS NOT DISTINCT FROM 'Helmets' THEN NULL ELSE a.amt END
FROM t CROSS JOIN sel LEFT JOIN a ON a.Title IS NOT DISTINCT FROM t.Title
