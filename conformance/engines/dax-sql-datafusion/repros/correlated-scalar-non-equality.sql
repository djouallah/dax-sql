-- A correlated scalar subquery whose correlation is not an equality (a running total).
CREATE TABLE t (k BIGINT, v DOUBLE);
INSERT INTO t VALUES (1, 10.0), (2, 20.0), (3, 30.0);
SELECT k, (SELECT sum(u.v) FROM t u WHERE u.k <= t.k) AS running FROM t ORDER BY 1;
