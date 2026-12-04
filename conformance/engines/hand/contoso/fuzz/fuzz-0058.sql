-- One row: there are products, so the sales by ship date.
SELECT CASE WHEN (SELECT count(*) FROM Product) = 0 THEN 0
            ELSE (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate) END
