-- A correlated scalar subquery inside CASE, and one with ORDER BY ... LIMIT.
CREATE TABLE t (k BIGINT, g VARCHAR);
INSERT INTO t VALUES (1, 'a'), (2, 'b'), (3, 'a');
SELECT k, CASE WHEN g = 'a' THEN (SELECT count(*) FROM t u WHERE u.g = t.g) ELSE 0 END AS n FROM t ORDER BY 1;
SELECT k, (SELECT u.k FROM t u WHERE u.g = t.g ORDER BY u.k DESC LIMIT 1) AS last FROM t ORDER BY 1;
