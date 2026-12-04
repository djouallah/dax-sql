-- per Line Number among Sales rows with a blank CustomerKey (COUNTROWS keeps every group);
-- v = SUM(Quantity), blank when no quantity
SELECT s."Line Number", SUM(s.Quantity) AS v
FROM Sales AS s
WHERE s.CustomerKey IS NULL
GROUP BY s."Line Number"
