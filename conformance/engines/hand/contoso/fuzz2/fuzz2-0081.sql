-- Per product name and year (each with its blank row), Clothing products: the smallest amount from
-- the year's start to its end.
WITH r AS (SELECT p.Name, d."Year", min(s.Amount) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
           JOIN Category k ON k.CategoryKey = p.CategoryKey JOIN "Date" d ON d."Date" = s.OrderDate
           WHERE k.Category IN ('zz-none', 'Clothing') GROUP BY p.Name, d."Year")
SELECT Name, "Year", m0 FROM r
