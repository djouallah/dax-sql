-- Role Paris: Customer keeps its Paris rows (no blank row under the role's filter).
WITH cust AS (SELECT CustomerKey, Customer, City FROM Customer WHERE City = 'Paris'),
k AS (SELECT DISTINCT City FROM cust)
SELECT (SELECT string_agg(City, ', ' ORDER BY City) FROM k),
       (SELECT string_agg(Customer, '|' ORDER BY CustomerKey DESC) FROM cust)
