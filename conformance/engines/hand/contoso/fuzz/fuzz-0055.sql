-- Per quarter and category (each with its blank row), under city Rome: all sales and Rome's customers.
WITH qs AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
     cats AS (SELECT Category FROM Category UNION ALL SELECT NULL)
SELECT q.Quarter, c.Category, (SELECT sum(Amount) FROM Sales),
  round((SELECT count(DISTINCT Customer) FROM Customer WHERE City = 'Rome'), 2)
FROM qs q, cats c
