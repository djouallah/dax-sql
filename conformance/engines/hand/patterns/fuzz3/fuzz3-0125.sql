-- Role Bikes (Category, and through it Subcategory, Product, Sales, Inventory and Budget, to Bikes:
-- none of the tables here). Every currency x title (each with its blank row): the rank among cities
-- of the average daily rate, which no city changes (Customer does not reach ExchangeRate): every
-- city ties, rank 1.
WITH cu AS (SELECT Currency FROM Currency UNION SELECT NULL),
     t AS (SELECT Title FROM Employee UNION SELECT NULL),
     cities AS (SELECT City FROM Customer UNION SELECT NULL),
     rk AS (SELECT 1 + count(*) FILTER (WHERE false) AS r FROM cities)  -- no city's value above another's
SELECT cu.Currency, t.Title, rk.r FROM cu CROSS JOIN t CROSS JOIN rk
