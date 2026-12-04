-- Every subcategory x currency (each with its blank row): the average quantity of the sales on the
-- last day name in text order (INDEX(-1) over ALL(Day Name) with its blank row, which sorts first).
WITH sc AS (SELECT Subcategory FROM Subcategory UNION SELECT NULL),
     cu AS (SELECT Currency FROM Currency UNION SELECT NULL),
     dn AS (SELECT "Day Name" AS d FROM "Date" UNION SELECT NULL),
     lastdn AS (SELECT d FROM dn ORDER BY d ASC NULLS FIRST OFFSET (SELECT count(*) - 1 FROM dn) LIMIT 1),
     a AS (SELECT sc.Subcategory, c.Currency, avg(s.Quantity) AS q
           FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
           JOIN Currency c USING (CurrencyCode) JOIN "Date" d ON d."Date" = s."Order Date"
           WHERE d."Day Name" IS NOT DISTINCT FROM (SELECT d FROM lastdn) GROUP BY ALL)
SELECT sc.Subcategory, cu.Currency, a.q FROM sc CROSS JOIN cu
LEFT JOIN a ON a.Subcategory IS NOT DISTINCT FROM sc.Subcategory AND a.Currency IS NOT DISTINCT FROM cu.Currency
