-- By subcategory and year: orders of the subcategory in the year among the orders holding a road
-- bike line in that year.
WITH s AS (SELECT sa."Order Number", sc.Subcategory, d.Year FROM Sales sa JOIN Product p USING (ProductKey)
           JOIN Subcategory sc USING (SubcategoryKey) JOIN "Date" d ON d."Date" = sa."Order Date"),
ro AS (SELECT DISTINCT Year, "Order Number" FROM s WHERE Subcategory = 'Road Bikes')
SELECT s.Subcategory, s.Year, count(DISTINCT s."Order Number")
FROM s JOIN ro USING (Year, "Order Number") GROUP BY ALL ORDER BY 1, 2
