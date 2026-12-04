-- ALL(name, rate): the store rows (store has no blank row); the rank of 0.05 among the rates, DESC and ASC dense
WITH a AS (SELECT DISTINCT s_store_name AS name, s_tax_percentage AS rate FROM store),
     k AS (SELECT name, rate, COALESCE(rate, 0) AS v FROM a)
SELECT name, rate,
  (SELECT count(*) FROM k WHERE v > 0.05) + 1 AS r,
  (SELECT count(DISTINCT v) FROM k WHERE v < 0.05) + 1 AS d
FROM a
ORDER BY name NULLS FIRST
