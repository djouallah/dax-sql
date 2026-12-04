-- TREATAS keeps the values the column has; as a filter it selects those rows.
WITH v(k) AS (VALUES (1), (9999))
SELECT (SELECT count(*) FROM Product WHERE ProductKey IN (SELECT k FROM v)),
       (SELECT count(DISTINCT k) FROM v WHERE k IN (SELECT ProductKey FROM Product))
