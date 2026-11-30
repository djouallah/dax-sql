-- generate_series bounds given by scalar subqueries.
CREATE TABLE t (d DATE);
INSERT INTO t VALUES (DATE '2024-01-01'), (DATE '2024-01-04');
SELECT * FROM generate_series((SELECT min(d) FROM t), (SELECT max(d) FROM t), INTERVAL '1 day');
