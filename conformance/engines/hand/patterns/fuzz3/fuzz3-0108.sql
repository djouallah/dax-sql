-- By subcategory (Subcategory's blank row too); rows with a measure.
-- m0: [Visual Category Rank] is blank with no category in scope: blank.
-- m1: twice the subcategory's sales delivered up to the Date table's last date, plus its inventory rows.
-- m2: the distinct titles (Employee is reached by nothing here; over the last year to date).
WITH sc AS (SELECT SubcategoryKey, Subcategory FROM Subcategory UNION ALL SELECT NULL, NULL),
     d AS (SELECT max("Date") AS d FROM "Date"),
     del AS (SELECT p.SubcategoryKey, sum(s.Quantity * s."Net Price") AS amt FROM Sales s JOIN Product p USING (ProductKey), d
             WHERE s."Delivery Date" <= d.d GROUP BY 1),
     inv AS (SELECT p.SubcategoryKey, count(*) AS n FROM Inventory i JOIN Product p USING (ProductKey) GROUP BY 1),
     t AS (SELECT nullif(count(DISTINCT Title), 0) AS n FROM Employee),
     r AS (SELECT sc.Subcategory, NULL::DOUBLE AS m0,
                  CASE WHEN del.amt IS NULL AND inv.n IS NULL THEN NULL ELSE coalesce(del.amt * 2, 0) + coalesce(inv.n, 0) END AS m1,
                  t.n AS m2
           FROM sc CROSS JOIN t LEFT JOIN del ON del.SubcategoryKey = sc.SubcategoryKey LEFT JOIN inv ON inv.SubcategoryKey = sc.SubcategoryKey)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
