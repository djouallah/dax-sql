-- Each unit with a latitude, of units HPR1 and BALDHWF1: its DUID, fuel, region, latitude and longitude, and [Average MWh a day],
-- AVERAGE(fct_summary_daily[output_mwh]) over the calendar's 2026-07-28 to 2026-08-11; units with no rows dropped.
SELECT d.DUID, d.FuelSourceDescriptor, d.Region, d.latitude, d.longitude, avg(s.output_mwh) AS mw
FROM dim_duid d JOIN fct_summary_daily s ON s.DUID = d.DUID
WHERE s.date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11' AND d.latitude IS NOT NULL AND (d.DUID IN ('HPR1', 'BALDHWF1'))
GROUP BY ALL
HAVING avg(s.output_mwh) IS NOT NULL
