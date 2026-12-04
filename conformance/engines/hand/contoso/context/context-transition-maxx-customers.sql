-- The highest of the customers' sales.
SELECT max(v) FROM (SELECT (SELECT sum(s.Amount) FROM Sales s JOIN Customer x USING (CustomerKey) WHERE x.Customer = c.Customer) AS v
                    FROM (SELECT DISTINCT Customer FROM Customer) c)
