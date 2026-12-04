-- Sales by city of the (color, year) pairs (Red, 2023) and (Blue, 2024).
SELECT c.City, sum(s.Amount)
FROM Sales s JOIN Product p USING (ProductKey) JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d."Date" = s.OrderDate
WHERE (p.Color, d.Year) IN (SELECT * FROM (VALUES ('Red', 2023), ('Blue', 2024)))
GROUP BY ALL ORDER BY c.City
