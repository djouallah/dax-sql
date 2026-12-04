-- per CustomerKey present in Sales (SUMMARIZECOLUMNS keeps it: COUNTROWS is never blank),
-- kept when DISTINCTCOUNTNOBLANK(CustomerKey) > 0, i.e. the key is not blank
SELECT s.CustomerKey, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s
WHERE s.CustomerKey IS NOT NULL
GROUP BY s.CustomerKey
