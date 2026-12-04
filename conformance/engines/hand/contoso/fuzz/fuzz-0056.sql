-- Per city and category with sales: quantity times the product's price, and the quantity.
SELECT c.City, k.Category, sum(s.Qty * p.Price), sum(s.Qty)
FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Category k ON k.CategoryKey = p.CategoryKey
GROUP BY c.City, k.Category
