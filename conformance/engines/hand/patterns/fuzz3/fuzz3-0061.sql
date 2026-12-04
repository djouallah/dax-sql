-- Currency does not filter Product: every currency (and the blank row) gets the count of all products.
WITH c AS (SELECT DISTINCT Currency FROM Currency UNION ALL SELECT NULL)
SELECT c.Currency, (SELECT count(DISTINCT Product) FROM Product) AS m0 FROM c
ORDER BY m0 DESC
