-- TOPN(5, ADDCOLUMNS(VALUES(Store[Store]), DISTINCTCOUNT(Date[Year])), [m0], DESC, Store, ASC): no
-- context transition, every store the same; the first five by name (blank first).
WITH v AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
m AS (SELECT Store, (SELECT count(DISTINCT Year) FROM "Date") AS m0 FROM v),
r AS (SELECT *, row_number() OVER (ORDER BY m0 DESC, lower(Store) ASC NULLS FIRST) AS rn FROM m)
SELECT Store, m0 FROM r WHERE rn <= 5
