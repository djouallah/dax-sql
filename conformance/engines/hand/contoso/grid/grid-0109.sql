-- the products the date's returns hold
SELECT r.Date, count(DISTINCT p.ProductKey)
FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey GROUP BY r.Date
