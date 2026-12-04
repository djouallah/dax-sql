-- A CASE's THEN evaluated on a batch of no rows, as though every row took it: a constant
-- there is one value, which a cast that fails on it raises, though no row reaches it
-- (case.rs expr_or_expr: a WHEN of no false and no null is "all true"). DuckDB: no rows, then
-- 1 and 2, then 1 and 2.
CREATE TABLE t AS SELECT * FROM (VALUES (1), (2)) AS v(column1);
-- No row passes the filter: an empty batch reaches the CASE.
SELECT CASE WHEN column1 > 100 THEN CAST(CASE WHEN column1 > 100 THEN 'boom' END AS INT) ELSE column1 END AS v
FROM t WHERE column1 * random() > 1000;
-- Every row: the THEN is taken by none.
SELECT CASE WHEN column1 > 100 THEN CAST(CASE WHEN column1 > 100 THEN 'boom' END AS INT) ELSE column1 END AS v FROM t;
-- The same, filtered on its own value (the filter pushed into the projection's input).
SELECT * FROM (SELECT CASE WHEN column1 > 100 THEN CAST(CASE WHEN column1 > 100 THEN 'boom' END AS INT) ELSE column1 END AS v FROM t) s
WHERE v IS NOT NULL;
