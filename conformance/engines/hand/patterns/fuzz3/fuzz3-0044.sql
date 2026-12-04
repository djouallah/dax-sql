-- SUMMARIZECOLUMNS over Title x Brand: the pairs that have sales, with their lowest net price.
SELECT e.Title, p.Brand, min(s."Net Price")
FROM Sales s JOIN Employee e USING (EmployeeKey) JOIN Product p USING (ProductKey)
GROUP BY ALL
