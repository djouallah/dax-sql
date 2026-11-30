-- A table function whose arguments are a row's columns (LATERAL).
CREATE TABLE t (a BIGINT, b BIGINT);
INSERT INTO t VALUES (1, 3), (10, 11);
SELECT t.a, s.v FROM t, LATERAL generate_series(t.a, t.b) AS s(v) ORDER BY 1, 2;
