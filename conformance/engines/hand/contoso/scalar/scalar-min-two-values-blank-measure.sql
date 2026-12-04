-- MIN / MAX of sales and a constant: a blank compared as 0, a blank that wins stays blank; rows
-- with both blank dropped (customers without sales, Customer's blank row).
WITH a AS (SELECT c.Customer, sum(s.Amount)::DOUBLE AS amt FROM Customer c LEFT JOIN Sales s ON s.CustomerKey = c.CustomerKey GROUP BY c.Customer),
r AS (SELECT Customer, CASE WHEN coalesce(amt, 0) < 500 THEN amt ELSE 500 END AS m,
                       CASE WHEN coalesce(amt, 0) > -1 THEN amt ELSE -1 END AS x FROM a)
SELECT Customer, m, x FROM r WHERE m IS NOT NULL OR x IS NOT NULL ORDER BY Customer
