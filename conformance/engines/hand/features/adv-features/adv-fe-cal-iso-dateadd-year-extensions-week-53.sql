-- DATEADD of the ISO week calendar a year forward: each date of the context against the date at the
-- same position in the next week year of the calendar table's sequence.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week Year") AS yi,
                  row_number() OVER (PARTITION BY "Week Year" ORDER BY "Date") AS pos
           FROM "Date"),
s13 AS (SELECT p."Date" FROM d x JOIN d p ON p.yi = x.yi + 1 AND p.pos = x.pos
        WHERE x."Date" BETWEEN DATE '2024-03-25' AND DATE '2024-03-27'),
s09 AS (SELECT p."Date" FROM d x JOIN d p ON p.yi = x.yi + 1 AND p.pos = x.pos
        WHERE x."Date" BETWEEN DATE '2024-02-29' AND DATE '2024-03-01')
SELECT (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM s13),
       (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM s09)
