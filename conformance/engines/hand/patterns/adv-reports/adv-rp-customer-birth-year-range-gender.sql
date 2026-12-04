-- Birth Year 1960..1989, by Gender: sales, customers, average order value.
SELECT c.Gender, sum(s.Quantity * s."Net Price"), count(DISTINCT s.CustomerKey),
       sum(s.Quantity * s."Net Price") / count(DISTINCT s."Order Number")
FROM Sales s JOIN Customer c USING (CustomerKey)
WHERE c."Birth Year" BETWEEN 1960 AND 1989
GROUP BY c.Gender
ORDER BY c.Gender
