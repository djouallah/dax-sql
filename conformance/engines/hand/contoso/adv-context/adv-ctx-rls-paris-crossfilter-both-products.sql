-- Role Paris: Customer holds Paris customers only; Sales rows of other customers are secured.
-- The security is no filter of the query: CROSSFILTER BOTH alone does not filter Product, a
-- year filter on Sales (through Date) does, and so does Sales as a table filter (its rows).
WITH ps AS (SELECT s.*, d.Year FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
            LEFT JOIN "Date" d ON d.Date = s.OrderDate)
SELECT (SELECT count(*) FROM Product),
       (SELECT count(*) FROM Product),
       (SELECT count(*) FROM Product WHERE ProductKey IN (SELECT ProductKey FROM ps WHERE Year = 2023)),
       (SELECT count(*) FROM Product WHERE ProductKey IN (SELECT ProductKey FROM ps))
