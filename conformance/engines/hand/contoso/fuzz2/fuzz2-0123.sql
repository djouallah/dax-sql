-- Returns between 2024-09-06 and 2023-12-11 (an empty range); the larger of products sold and the largest sale.
SELECT (SELECT sum(x.ReturnQty) FROM Returns x WHERE x."Date" BETWEEN DATE '2024-09-06' AND DATE '2023-12-11'),
       greatest((SELECT nullif(count(*), 0) FROM Product p WHERE (SELECT sum(Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey) > 0),
                (SELECT max(Amount) FROM Sales))
