-- ADDCOLUMNS without CALCULATE: no context transition, every pair (blank rows included) gets the average of all returns.
SELECT c.Customer, k.Category, (SELECT avg(ReturnQty) FROM Returns)
FROM (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL) c, (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL) k
