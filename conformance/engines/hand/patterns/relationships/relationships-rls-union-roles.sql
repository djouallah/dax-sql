-- Roles France and Bikes: a sale is visible when either role lets it through (a French customer or a bike).
SELECT c.Category, cu.Country, count(*), sum(s.Quantity * s."Net Price")
FROM Sales s LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
LEFT JOIN Customer cu USING (CustomerKey)
WHERE cu.Country = 'France' OR c.Category = 'Bikes'
GROUP BY ALL
