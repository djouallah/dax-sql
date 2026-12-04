-- Each customer's (key, first order date) pair kept on Sales: the customers that have sales.
WITH f AS (SELECT CustomerKey, min("Order Date") AS d FROM Sales GROUP BY ALL)
SELECT count(DISTINCT s.CustomerKey) FROM Sales s JOIN f ON f.CustomerKey = s.CustomerKey AND f.d = s."Order Date"
