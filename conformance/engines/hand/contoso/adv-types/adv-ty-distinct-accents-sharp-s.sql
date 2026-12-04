-- DISTINCT folds only the ASCII letters' case: accented letters' case, accents, ß/ss and æ/ae stay distinct.
WITH t(k, c) AS (VALUES (1, 'Å'), (1, 'å'), (2, 'é'), (2, 'e'), (3, 'ß'), (3, 'ss'), (4, 'æ'), (4, 'ae'), (5, 'Ünïcorn'), (5, 'ünïcorn')),
n AS (SELECT k, count(DISTINCT translate(c, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz')) AS n FROM t GROUP BY k)
SELECT (SELECT n FROM n WHERE k = 1), (SELECT n FROM n WHERE k = 2), (SELECT n FROM n WHERE k = 3), (SELECT n FROM n WHERE k = 4), (SELECT n FROM n WHERE k = 5)
