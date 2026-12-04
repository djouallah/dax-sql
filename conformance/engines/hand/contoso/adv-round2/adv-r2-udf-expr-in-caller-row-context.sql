-- Each product name (with Product's blank row): its sales in 2023 and 2024, its quantity in 2024.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
     sy AS (SELECT p.Name, d.Year, s.Amount, s.Qty FROM Sales s JOIN Product p USING (ProductKey) JOIN "Date" d ON d."Date" = s.OrderDate)
SELECT n.Name,
       (SELECT sum(Amount) FROM sy WHERE sy.Name = n.Name AND Year = 2023),
       (SELECT sum(Amount) FROM sy WHERE sy.Name = n.Name AND Year = 2024),
       (SELECT sum(Qty) FROM sy WHERE sy.Name = n.Name AND Year = 2024)
FROM names n ORDER BY n.Name NULLS FIRST
