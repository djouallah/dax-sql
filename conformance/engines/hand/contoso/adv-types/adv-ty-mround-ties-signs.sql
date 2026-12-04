-- MROUND: the nearest multiple, ties half away from zero; a zero multiple gives 0
WITH c(i, x, m) AS (VALUES (1, -7, -3), (2, 7.5, 3), (3, -7.5, -3), (4, 2.5, 1), (5, 5, 0), (6, 0, 5), (7, 10, 4), (8, -10, -4)),
r AS (SELECT list(CASE WHEN m = 0 THEN 0 ELSE round(CAST(x AS DECIMAL(38, 10)) / m, 0) * m END::DOUBLE ORDER BY i) AS l FROM c)
SELECT l[1], l[2], l[3], l[4], l[5], l[6], l[7], l[8] FROM r
