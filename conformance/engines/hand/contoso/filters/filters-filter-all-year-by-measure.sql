-- Sales of the years with more than 3 orders.
WITH x AS (SELECT d.Year, s.Amount FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate),
     yrs AS (SELECT Year FROM x GROUP BY Year HAVING count(*) > 3)
SELECT (SELECT sum(Amount) FROM x WHERE Year IN (SELECT Year FROM yrs))
