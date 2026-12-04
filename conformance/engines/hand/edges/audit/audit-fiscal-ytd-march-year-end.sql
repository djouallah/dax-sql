-- DATESYTD with a year end of month M: the dates of the table from the day after the last year end
-- up to the date in context.
WITH a(ord, ye_month, d) AS (VALUES (1, 3, DATE '2023-04-02'), (2, 9, DATE '2023-10-02'), (3, 6, DATE '2023-07-02')),
s AS (SELECT ord, d,
        CASE WHEN month(d) > ye_month THEN make_date(year(d), ye_month, 1) ELSE make_date(year(d) - 1, ye_month, 1) END
          + INTERVAL 1 MONTH AS start FROM a),
c AS (SELECT ord, (SELECT CASE WHEN count(*) = 0 THEN NULL ELSE count(*) END FROM "Date" t
                   WHERE t."Date" >= s.start AND t."Date" <= s.d) AS n FROM s)
SELECT max(n) FILTER (ord = 1), max(n) FILTER (ord = 2), max(n) FILTER (ord = 3) FROM c
