-- For each month (the last date d of the month over all years): DIVIDE(orders placed by d and
-- delivered after d, the month's highest net price), products other than "Road Bike B"; ranked
-- (DESC, BLANK as 0) among the same value for each subcategory of ALL(Subcategory[Subcategory])
-- (its blank row: BLANK). The blank month has no date: BLANK, rank 1. TOPN 3 keeps the ties.
WITH m AS (SELECT Month, max("Date") AS d FROM "Date" GROUP BY ALL UNION ALL SELECT NULL, NULL),
     sc AS (SELECT DISTINCT Subcategory FROM Subcategory UNION ALL SELECT NULL),
     s AS (SELECT s.*, p.Product, sc.Subcategory, d.Month FROM Sales s JOIN Product p USING (ProductKey)
           JOIN Subcategory sc USING (SubcategoryKey) JOIN "Date" d ON d."Date" = s."Order Date"
           WHERE p.Product IS DISTINCT FROM 'Road Bike B'),
     cur AS (SELECT m.Month,
               (SELECT count(DISTINCT "Order Number") FROM s WHERE "Order Date" <= m.d AND "Delivery Date" > m.d)
               / (SELECT max("Net Price") FROM s WHERE s.Month = m.Month) AS v
             FROM m),
     per AS (SELECT m.Month, sc.Subcategory,
               (SELECT count(DISTINCT "Order Number") FROM s WHERE s.Subcategory = sc.Subcategory AND "Order Date" <= m.d AND "Delivery Date" > m.d)
               / (SELECT max("Net Price") FROM s WHERE s.Month = m.Month AND s.Subcategory = sc.Subcategory) AS v
             FROM m, sc),
     r AS (SELECT cur.Month, 1 + (SELECT count(*) FROM per WHERE per.Month IS NOT DISTINCT FROM cur.Month
                                  AND coalesce(nullif(per.v, 'NaN'::DOUBLE), 0) > coalesce(cur.v, 0)) AS m0
           FROM cur)
SELECT Month, m0 FROM r QUALIFY rank() OVER (ORDER BY m0 DESC) <= 3
