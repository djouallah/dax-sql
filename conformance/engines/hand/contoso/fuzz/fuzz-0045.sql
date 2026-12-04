-- Per city: the largest quantity of its customers' sales; a city without sales is left out.
SELECT c.City, max(s.Qty) AS m0
FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.City
