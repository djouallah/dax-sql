-- Customers other than Bob (blank row kept). Per price (blank row included): the smallest sale over
-- the best customer's sales; the smallest return at the price (Customer does not reach Returns).
WITH prices AS (SELECT DISTINCT Price FROM Product UNION SELECT NULL),
     sc AS (SELECT s.*, x.Price FROM Sales s JOIN Product x USING (ProductKey) JOIN Customer c USING (CustomerKey)
            WHERE c.Customer <> 'Bob'),
     v AS (SELECT p.Price,
             (SELECT min(Amount) FROM sc WHERE sc.Price IS NOT DISTINCT FROM p.Price)
               / NULLIF(abs((SELECT max(t) FROM (SELECT sum(Amount) AS t FROM sc WHERE sc.Price IS NOT DISTINCT FROM p.Price GROUP BY CustomerKey))), 0) AS m0,
             (SELECT min(r.ReturnQty) FROM Returns r JOIN Product x USING (ProductKey) WHERE x.Price IS NOT DISTINCT FROM p.Price) AS m1
           FROM prices p)
SELECT * FROM v WHERE m0 IS NOT NULL OR m1 IS NOT NULL
