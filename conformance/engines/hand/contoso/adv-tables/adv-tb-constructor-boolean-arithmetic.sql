-- A table constructor of (number, boolean) rows: TRUE + 1 is 2, FALSE + 1 is 1.
SELECT v1, v2, v2::INT + 1, v1 <> 0 AND v2
FROM (VALUES (1, true), (0, false)) t(v1, v2)
ORDER BY v1
