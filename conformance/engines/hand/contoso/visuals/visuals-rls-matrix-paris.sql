-- Role Paris: Customer keeps Paris rows only (its blank row fails the filter), Sales only their rows.
-- All Sales (ALL(Sales) under the role) is never blank, so every Customer x Product pair (Product's
-- blank row included) is a row; subtotals per customer and the grand total.
WITH cu AS (SELECT CustomerKey, Customer FROM Customer WHERE City = 'Paris'),
     s AS (SELECT cu.Customer, s.ProductKey, s.Amount FROM Sales s JOIN cu ON cu.CustomerKey = s.CustomerKey),
     tot AS (SELECT sum(Amount) AS a FROM s),
     prod AS (SELECT ProductKey, Name FROM Product UNION ALL SELECT NULL, NULL),
     grid AS (SELECT DISTINCT cu.Customer, prod.Name FROM cu CROSS JOIN prod),
     cell AS (SELECT s.Customer, p.Name, sum(s.Amount) AS a FROM s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ALL),
     rows_ AS (
       SELECT NULL AS Customer, NULL AS Name, true AS gt, true AS dm1, (SELECT a FROM tot) AS sa
       UNION ALL
       SELECT Customer, NULL, false, true, (SELECT sum(Amount) FROM s WHERE s.Customer = c.Customer) FROM (SELECT DISTINCT Customer FROM cu) c
       UNION ALL
       SELECT g.Customer, g.Name, false, false, cell.a FROM grid g
       LEFT JOIN cell ON cell.Customer = g.Customer AND cell.Name IS NOT DISTINCT FROM g.Name)
SELECT Customer, Name, gt, dm1, sa, (SELECT a FROM tot) FROM rows_
ORDER BY gt DESC, Customer, dm1 DESC, Name NULLS FIRST
