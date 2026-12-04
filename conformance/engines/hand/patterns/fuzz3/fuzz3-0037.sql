-- Employee does not reach Product: every day name (and Date's blank row) counts every product.
WITH dn AS (SELECT DISTINCT "Day Name" AS d FROM "Date" UNION ALL SELECT NULL)
SELECT d, (SELECT count(*) FROM Product WHERE EXISTS (SELECT 1 FROM Employee WHERE Title = 'Associate')) FROM dn
