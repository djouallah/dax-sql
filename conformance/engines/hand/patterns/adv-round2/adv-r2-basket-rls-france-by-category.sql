-- Role France. By category: orders of the category that hold a bike (a bike line of France's
-- sales), their share of the category's orders, the category's orders.
WITH s AS (SELECT sa.*, c.Category FROM Sales sa JOIN Customer cu USING (CustomerKey)
           JOIN Product p USING (ProductKey) JOIN Subcategory sc USING (SubcategoryKey) JOIN Category c USING (CategoryKey)
           WHERE cu.Country = 'France'),
bo AS (SELECT DISTINCT "Order Number" FROM s WHERE Category = 'Bikes'),
r AS (SELECT Category,
        NULLIF(count(DISTINCT "Order Number") FILTER (WHERE "Order Number" IN (SELECT * FROM bo)), 0) AS wb,
        count(DISTINCT "Order Number") AS o
      FROM s GROUP BY Category)
SELECT Category, wb, wb / o, o FROM r ORDER BY Category
