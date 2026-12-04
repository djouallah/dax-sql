-- TOPN(1, ADDCOLUMNS(VALUES(Store[Store]), CALCULATE(DISTINCTCOUNT(Store[Store]), ...)), [m0], DESC,
-- Store, ASC): each store counts itself (the blank row: blank, last); the first by name wins a tie.
WITH v AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
m AS (SELECT v.Store, nullif((SELECT count(DISTINCT x.Store) FROM Store x WHERE x.Store = v.Store), 0) AS m0 FROM v),
r AS (SELECT *, row_number() OVER (ORDER BY m0 DESC NULLS LAST, lower(Store) ASC NULLS FIRST) AS rn FROM m)
SELECT Store, m0 FROM r WHERE rn <= 1
