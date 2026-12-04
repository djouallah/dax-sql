-- DATESINPERIOD of the ISO week calendar: the dates of the calendar table between a date and the date
-- at the same position that many periods away in the calendar's sequence (days: the dates themselves;
-- years: the week years; weeks: the weeks), the far end excluded.
WITH d AS (SELECT *, row_number() OVER (ORDER BY "Date") AS di,
                  dense_rank() OVER (ORDER BY "Week Year") AS yi, row_number() OVER (PARTITION BY "Week Year" ORDER BY "Date") AS ypos,
                  dense_rank() OVER (ORDER BY "Week") AS wi, row_number() OVER (PARTITION BY "Week" ORDER BY "Date") AS wpos
           FROM "Date"),
days AS (SELECT p.* FROM d x JOIN d p ON p.di <= x.di AND p.di > x.di - 10 WHERE x."Date" = DATE '2024-02-27'),
yr AS (SELECT p.* FROM d x JOIN d p ON p."Date" <= x."Date" AND (p.yi > x.yi - 1 OR (p.yi = x.yi - 1 AND p.ypos > x.ypos))
       WHERE x."Date" = DATE '2024-12-31'),
wk AS (SELECT p.* FROM d x JOIN d p ON p."Date" >= x."Date" AND (p.wi < x.wi + 3 OR (p.wi = x.wi + 3 AND p.wpos < x.wpos))
       WHERE x."Date" = DATE '2024-01-24')
SELECT (SELECT nullif(count(*), 0) FROM days), (SELECT min("Date") FROM days),
       (SELECT nullif(count(*), 0) FROM yr), (SELECT min("Date") FROM yr),
       (SELECT nullif(count(*), 0) FROM wk)
