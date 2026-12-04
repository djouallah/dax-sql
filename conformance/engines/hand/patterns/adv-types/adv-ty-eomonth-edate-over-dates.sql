-- EOMONTH is the month's last day; EDATE adds months, clamped to the month's end.
WITH d AS (SELECT "Date" AS d FROM "Date")
SELECT nullif(count(*) FILTER (WHERE last_day(d) = d), 0),
       nullif(count(*) FILTER (WHERE (d + INTERVAL 1 MONTH)::DATE = last_day((d + INTERVAL 1 MONTH)::DATE)
                                 AND (d + INTERVAL 1 MONTH)::DATE = last_day((date_trunc('month', d) + INTERVAL 1 MONTH)::DATE)), 0),
       nullif(count(*) FILTER (WHERE ((d + INTERVAL 1 MONTH) - INTERVAL 1 MONTH)::DATE <> d), 0),
       nullif(count(*) FILTER (WHERE day((d + INTERVAL 12 MONTH)::DATE) <> day(d)), 0)
FROM d
