-- Month -1 (none): the smallest amount in an empty date range (blank), and the larger of the
-- average price (Date does not reach Product) and the smallest quantity (blank).
SELECT (SELECT min(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
         WHERE d."Month" IN (-1) AND s.OrderDate BETWEEN DATE '2024-02-15' AND DATE '1999-01-01') AS m0,
       greatest((SELECT avg(Price) FROM Product),
                (SELECT min(s.Qty) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Month" IN (-1))) AS m1
