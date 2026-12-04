-- Smallest quantity of customers in Berlin and London; no row when blank.
SELECT m0 FROM (SELECT min(s.Qty) AS m0 FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
                WHERE c.City IN ('Berlin', 'London')) WHERE m0 IS NOT NULL
