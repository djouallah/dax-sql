-- the number holds 15 significant digits: those, then zeros up to the pattern's 25 decimals
WITH r AS (SELECT 1 / 3 AS x, 15 - (floor(log10(abs(1 / 3))) + 1)::INT AS k)
SELECT rpad(printf('%.' || k || 'f', x), (length(printf('%.0f', trunc(x))) + 1 + 25)::INT, '0') FROM r
