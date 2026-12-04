-- [Generation MWh] per fuel: daily output_mwh plus the 5-minute reads after the newest whole day / 12
WITH last AS (SELECT max(date) AS d FROM fct_summary_daily),
gu AS (SELECT DUID, output_mwh AS v FROM fct_summary_daily
       UNION ALL
       SELECT DUID, greatest(coalesce(mw, 0), 0)::DOUBLE / 12 FROM fct_summary WHERE date > (SELECT d FROM last))
SELECT d.FuelSourceDescriptor, sum(gu.v) AS v
FROM gu JOIN dim_duid d ON d.DUID = gu.DUID
GROUP BY d.FuelSourceDescriptor HAVING sum(gu.v) IS NOT NULL
