-- Three months back from 2024-04-30: a month end aligns to month ends.
WITH p AS (SELECT DATE '2024-04-30' AS e),
b AS (SELECT CASE WHEN e = last_day(e) THEN last_day(CAST(e - INTERVAL 3 MONTH AS DATE)) ELSE CAST(e - INTERVAL 3 MONTH AS DATE) END AS s, e FROM p)
SELECT nullif(count(*), 0) FROM "Date" d, b WHERE CAST(d."Date" AS DATE) > b.s AND CAST(d."Date" AS DATE) <= b.e
