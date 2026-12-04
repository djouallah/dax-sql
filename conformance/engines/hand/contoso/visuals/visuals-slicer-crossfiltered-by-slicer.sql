SELECT cu.City, count(*)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
WHERE c.Category = 'Clothing'
GROUP BY cu.City ORDER BY cu.City
