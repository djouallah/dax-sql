-- Each of fct_summary's units with a latitude, units HPR1 and BALDHWF1, 2026-08-09 to 2026-08-11: DUID, its unit's fuel, region,
-- latitude and longitude, and [Average MW], AVERAGE(fct_summary[mw]) (a fixed decimal, 4 places).
SELECT s.DUID, d.FuelSourceDescriptor, d.Region, d.latitude, d.longitude, round(avg(s.mw), 4)::DECIMAL(19, 4) AS mw
FROM fct_summary s JOIN dim_duid d ON d.DUID = s.DUID
WHERE s.date BETWEEN DATE '2026-08-09' AND DATE '2026-08-11' AND d.latitude IS NOT NULL AND (s.DUID IN ('HPR1', 'BALDHWF1'))
GROUP BY ALL
HAVING avg(s.mw) IS NOT NULL
