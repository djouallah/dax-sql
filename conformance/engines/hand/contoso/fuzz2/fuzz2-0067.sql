-- Quantity of customers Chloe and Dan; no row when blank.
SELECT m0 FROM (SELECT sum(s.Qty) AS m0 FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
                WHERE c.Customer IN ('Chloe', 'Dan')) WHERE m0 IS NOT NULL
