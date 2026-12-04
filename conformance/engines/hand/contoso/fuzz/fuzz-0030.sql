-- Smallest return between two dates; distinct prices (the date filter does not reach Product).
SELECT (SELECT min(x.ReturnQty) FROM Returns x WHERE x."Date" BETWEEN DATE '2023-04-21' AND DATE '2024-02-18'),
       (SELECT count(DISTINCT Price) FROM Product)
