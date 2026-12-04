-- By year: the accounts whose holders bought that year (Sales -> Customer -> bridge -> Account,
-- the CROSSFILTERs both ways), and the customers who bought.
WITH f AS (
  SELECT d."Year", s.CustomerKey FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
     acc AS (
  SELECT y."Year", COUNT(DISTINCT a.AccountKey) AS n
  FROM (SELECT DISTINCT "Year", CustomerKey FROM f) y
  JOIN AccountCustomer ac ON ac.CustomerKey = y.CustomerKey
  JOIN Account a ON a.AccountKey = ac.AccountKey GROUP BY y."Year"),
     cus AS (SELECT "Year", COUNT(DISTINCT CustomerKey) AS n FROM f GROUP BY "Year")
SELECT cus."Year", acc.n, cus.n
FROM cus LEFT JOIN acc ON acc."Year" = cus."Year"
ORDER BY cus."Year"
