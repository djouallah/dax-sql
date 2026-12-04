SELECT v FROM (VALUES (1), (1), (2), (3)) t(v)
WHERE v IN (SELECT * FROM (VALUES (1), (3), (3)))
ORDER BY v
