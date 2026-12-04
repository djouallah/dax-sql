-- Under the France role (Customer[Country] = "France") and Year 2024: customers, new customers,
-- accounts held (bridge cross-filtered both ways), customers through expanded Sales.
WITH cust AS (SELECT CustomerKey FROM Customer WHERE Country = 'France'),
s AS (SELECT * FROM Sales WHERE CustomerKey IN (SELECT CustomerKey FROM cust)),
s24 AS (SELECT s.* FROM s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2024),
first AS (SELECT CustomerKey, min("Order Date") AS fd FROM s GROUP BY 1)
SELECT
  nullif((SELECT count(DISTINCT CustomerKey) FROM s24), 0),
  nullif((SELECT count(DISTINCT CustomerKey) FROM s24 WHERE CustomerKey IN (SELECT CustomerKey FROM first WHERE fd >= DATE '2024-01-01')), 0),
  -- the role hides rows (Customer, and AccountCustomer and Sales through one-way security filtering) but puts
  -- no filter in the context: the bridge has none to carry to Account, which the role does not reach
  nullif((SELECT count(*) FROM Account), 0),
  nullif((SELECT count(*) FROM Customer WHERE CustomerKey IN (SELECT CustomerKey FROM s24)), 0)
