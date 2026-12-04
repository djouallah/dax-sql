-- No filter on Date: TOTALYTD is the year of the calendar's last date, up to it.
WITH c AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL),
     y AS (SELECT max("Date") AS hi FROM "Date")
SELECT c.Category,
  (SELECT sum(s."Net Price") FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category k USING (CategoryKey), y
   WHERE k.Category = c.Category AND s."Order Date" BETWEEN date_trunc('year', y.hi)::DATE AND y.hi)
FROM c
