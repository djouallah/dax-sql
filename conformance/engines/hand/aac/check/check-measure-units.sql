-- [Units] per dim_calendar date over the newest week fct_summary holds. The date filter is on
-- dim_calendar, so [Reads 5 minutes] is false: count the distinct DUIDs of fct_summary_daily that day
-- united with fct_summary's DUIDs on days after the newest whole day (MAX(fct_summary_daily[date])
-- over everything). KEEPFILTERS(dim_duid[FuelSourceDescriptor] <> "Rooftop solar") keeps DUIDs whose
-- dim_duid row is not rooftop solar, including the blank row (unmatched DUIDs) and a blank fuel.
-- A count of zero is blank and the day is dropped.
WITH newest AS (SELECT max(date) AS d FROM fct_summary),
     last_day AS (SELECT max(date) AS d FROM fct_summary_daily),
     days AS (
       SELECT c.date FROM dim_calendar c, newest
       WHERE c.date > newest.d - INTERVAL 7 DAY AND c.date <= newest.d),
     ok AS (
       SELECT x.DUID FROM (SELECT DUID FROM fct_summary_daily UNION SELECT DUID FROM fct_summary) x
       LEFT JOIN dim_duid u ON u.DUID = x.DUID
       WHERE coalesce(u.FuelSourceDescriptor, '') <> 'Rooftop solar'),
     ids AS (
       SELECT d.date, f.DUID FROM days d JOIN fct_summary_daily f ON f.date = d.date
       UNION
       SELECT d.date, f.DUID FROM days d JOIN fct_summary f ON f.date = d.date, last_day
       WHERE d.date > last_day.d)
SELECT ids.date, count(DISTINCT coalesce(ids.DUID, ''))
FROM ids WHERE ids.DUID IN (SELECT DUID FROM ok) OR ids.DUID IS NULL
GROUP BY ids.date
ORDER BY ids.date
