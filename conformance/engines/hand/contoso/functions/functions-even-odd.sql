-- EVEN: up, away from zero, to an even integer; ODD: to an odd integer (ODD(0) = 1).
WITH x(i, v) AS (VALUES (1, -3.5), (2, -1), (3, 0), (4, 0.5), (5, 2.2), (6, 3)),
r AS (SELECT i, CASE WHEN v < 0 THEN -1 ELSE 1 END AS s, ceil(abs(v)) AS c, ceil(abs(v) / 2) * 2 AS e FROM x),
o AS (SELECT i, s * e AS ev, s * CASE WHEN c % 2 = 1 THEN c ELSE c + 1 END AS od FROM r)
SELECT (SELECT ev FROM o WHERE i = 1), (SELECT ev FROM o WHERE i = 2), (SELECT ev FROM o WHERE i = 3),
       (SELECT ev FROM o WHERE i = 4), (SELECT ev FROM o WHERE i = 5), (SELECT ev FROM o WHERE i = 6),
       (SELECT od FROM o WHERE i = 1), (SELECT od FROM o WHERE i = 2), (SELECT od FROM o WHERE i = 3),
       (SELECT od FROM o WHERE i = 4), (SELECT od FROM o WHERE i = 5), (SELECT od FROM o WHERE i = 6)
