-- MinD is the first date of the calendar (no filter on Date): no customer's first order is before
-- it, so [Customers Returning] is BLANK for every subcategory and SUMMARIZECOLUMNS drops them all.
WITH f AS (SELECT sc.Subcategory, s.CustomerKey, min(s."Order Date") AS first
           FROM Sales s JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) GROUP BY ALL)
SELECT Subcategory, count(*) FROM f WHERE first < (SELECT min("Date") FROM "Date") GROUP BY ALL
