-- EVEN and ODD round away from zero to the next even / odd integer; blank stays blank.
WITH v(k, x) AS (VALUES (0, -1.5), (1, -1.5), (2, 0), (3, 0), (4, 3), (5, 2), (6, NULL)),
     e AS (SELECT k, x, sign(x) AS sg, ceil(abs(x)) AS a FROM v)
SELECT max(CASE WHEN k = 0 THEN sg * (a + a % 2) END),
       max(CASE WHEN k = 1 THEN sg * (CASE WHEN a % 2 = 1 THEN a ELSE a + 1 END) END),
       max(CASE WHEN k = 2 THEN CASE WHEN sg = 0 THEN 1 ELSE sg * (CASE WHEN a % 2 = 1 THEN a ELSE a + 1 END) END END),
       max(CASE WHEN k = 3 THEN sg * (a + a % 2) END),
       max(CASE WHEN k = 4 THEN sg * (a + a % 2) END),
       max(CASE WHEN k = 5 THEN sg * (CASE WHEN a % 2 = 1 THEN a ELSE a + 1 END) END),
       max(CASE WHEN k = 6 THEN sg * (a + a % 2) END) FROM e
