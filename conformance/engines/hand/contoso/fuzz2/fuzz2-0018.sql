-- HASONEVALUE(Price) is false with no product filter: every value blank, no rows.
SELECT City, NULL::DOUBLE FROM Customer WHERE (SELECT count(DISTINCT Price) FROM Product) = 1 AND false
