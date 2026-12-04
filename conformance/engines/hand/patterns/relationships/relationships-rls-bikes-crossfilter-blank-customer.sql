-- Role Bikes: sales of bikes only. VALUES(Customer key) is every customer and the blank row; with
-- CROSSFILTER BOTH only the customers of the year's visible sales.
WITH s AS (SELECT d.Year, s.CustomerKey, s.Quantity * s."Net Price" AS a
      FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
      LEFT JOIN "Date" d ON d.Date = s."Order Date" WHERE c.Category = 'Bikes'),
y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL)
SELECT y.Year,
  (SELECT sum(a) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year),
  (SELECT count(*) + 1 FROM Customer),
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year),
  (SELECT NULLIF(count(*), 0) FROM Customer cu WHERE cu.CustomerKey IN (SELECT CustomerKey FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year)),
  (SELECT string_agg(Country || '|', ',' ORDER BY Country) FROM (SELECT DISTINCT Country FROM Customer cu
     WHERE cu.CustomerKey IN (SELECT CustomerKey FROM s WHERE s.Year IS NOT DISTINCT FROM y.Year)))
FROM y ORDER BY y.Year NULLS FIRST
