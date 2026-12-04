-- VALUES('Date'[Weekend]): its values and the Date table's blank row; Weekend does not reach
-- Product, so each row counts every product
WITH w AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL)
SELECT Weekend, (SELECT nullif(count(*), 0) FROM Product) FROM w
