-- Every customer name, and the blank row of Customer (one side of Sales): one value each.
WITH v AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL)
SELECT Customer, true, Customer FROM v
