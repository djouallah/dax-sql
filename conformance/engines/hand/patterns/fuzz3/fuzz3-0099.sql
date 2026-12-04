-- City x gender as Customer holds them (with its blank row) x every category (with its blank row).
-- m0: the length of the years (Date's blank row too) joined by ',' times that of the category's
-- products joined by ',' (the blank category: Product's blank row, an empty text, length 0, not
-- blank). m1: the category's inventory rows. m2: its largest budget. Customer reaches none of them.
WITH cg AS (SELECT DISTINCT City, Gender FROM Customer UNION SELECT NULL, NULL),
     cat AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
     yrs AS (SELECT length(string_agg(coalesce(Year::VARCHAR, ''), ',')) AS n FROM (SELECT Year FROM "Date" UNION SELECT NULL)),
     prods AS (SELECT cat.CategoryKey,
                      coalesce((SELECT length(string_agg(p.Product, ',')) FROM Product p JOIN Subcategory sc USING (SubcategoryKey)
                                WHERE sc.CategoryKey = cat.CategoryKey), 0) AS n,
                      (SELECT nullif(count(*), 0) FROM Inventory i JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey)
                       WHERE sc.CategoryKey = cat.CategoryKey) AS snaps,
                      (SELECT max(Budget) FROM Budget b WHERE b.CategoryKey = cat.CategoryKey) AS bud
               FROM cat)
SELECT cg.City, cat.Category, cg.Gender, yrs.n * prods.n, prods.snaps, prods.bud::DOUBLE
FROM cg CROSS JOIN cat JOIN prods ON prods.CategoryKey IS NOT DISTINCT FROM cat.CategoryKey CROSS JOIN yrs
