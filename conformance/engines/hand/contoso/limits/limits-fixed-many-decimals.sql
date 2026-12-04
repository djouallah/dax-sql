-- the number holds 15 significant digits: those, then zeros up to the decimals asked
WITH v AS (SELECT 1 / 3 AS x, 25 AS n UNION ALL SELECT 2 / 3, 30),
     r AS (SELECT n, 15 - (floor(log10(abs(x))) + 1)::INT AS k, x FROM v),
     t AS (SELECT n, rpad(printf('%.' || k || 'f', x), (length(printf('%.0f', trunc(x))) + 1 + n)::INT, '0') AS s FROM r)
SELECT (SELECT s FROM t WHERE n = 25), (SELECT s FROM t WHERE n = 30)
