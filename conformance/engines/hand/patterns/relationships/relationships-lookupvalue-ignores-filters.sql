-- Categories (the blank row too) under 2022 and Germany; the lookups ignore the filters.
WITH cat AS (SELECT Category FROM Category UNION ALL SELECT NULL),
s AS (SELECT c.Category, s.Quantity * s."Net Price" AS a
      FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Customer cu USING (CustomerKey)
      LEFT JOIN Product p USING (ProductKey) LEFT JOIN Subcategory sc USING (SubcategoryKey) LEFT JOIN Category c USING (CategoryKey)
      WHERE d.Year = 2022 AND cu.Country = 'Germany')
SELECT cat.Category,
  (SELECT sum(a) FROM s WHERE s.Category IS NOT DISTINCT FROM cat.Category),
  (SELECT CategoryKey FROM Category WHERE Category = 'Bikes'),
  (SELECT Subcategory FROM Subcategory WHERE SubcategoryKey = 1),
  (SELECT Country FROM Customer WHERE CustomerKey = 5),
  (SELECT Rate FROM ExchangeRate WHERE Date = DATE '2023-05-17' AND CurrencyCode = 'EUR')
FROM cat ORDER BY cat.Category NULLS FIRST
