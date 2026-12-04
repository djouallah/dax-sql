-- Sales of products whose name contains "Bike" (SEARCH: case-insensitive), by subcategory and year.
SELECT sc.Subcategory, d.Year, sum(s.Quantity * s."Net Price")
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN "Date" d ON d.Date = s."Order Date"
WHERE contains(lower(p.Product), 'bike')
GROUP BY ALL
ORDER BY sc.Subcategory, d.Year
