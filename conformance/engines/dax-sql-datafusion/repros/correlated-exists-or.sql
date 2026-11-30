-- EXISTS under OR; a correlated subquery in a join condition.
CREATE TABLE t (k BIGINT);
INSERT INTO t VALUES (1), (2), (3);
CREATE TABLE u (k BIGINT);
INSERT INTO u VALUES (2), (4);
SELECT k FROM t WHERE k = 1 OR EXISTS (SELECT 1 FROM u WHERE u.k = t.k) ORDER BY 1;
SELECT t.k, v.k FROM t JOIN u v ON v.k = (SELECT max(w.k) FROM u w WHERE w.k <= t.k + 1) ORDER BY 1;
