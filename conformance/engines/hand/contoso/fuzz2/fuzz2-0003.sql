-- Per price (the blank row included): the distinct cities of Customer, which Product does not reach
-- (DISTINCTCOUNT leaves the blank row out).
WITH prices AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL)
SELECT Price, (SELECT count(DISTINCT City) FROM Customer) FROM prices
