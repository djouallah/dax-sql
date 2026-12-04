-- Per quarter (blank row included): Date does not reach Product: the average price, rounded.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL)
SELECT Quarter, abs(round((SELECT avg(Price) FROM Product), 0)) FROM q
