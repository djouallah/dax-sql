-- Per year: distinct customer keys of sales, and customers having a sale (the expanded Sales filter).
SELECT d.Year, count(DISTINCT s.CustomerKey),
       (SELECT nullif(count(*), 0) FROM Customer c WHERE c.CustomerKey IN
          (SELECT s2.CustomerKey FROM Sales s2 JOIN "Date" d2 ON d2.Date = s2."Order Date" WHERE d2.Year = d.Year))
FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" GROUP BY d.Year ORDER BY d.Year
