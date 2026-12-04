-- [Generation MWh] by year and fuel: the daily rows plus the 5-minute rows after the newest whole
-- day (BLANK + x = x).
WITH p AS (SELECT max(date)::DATE AS last FROM fct_summary_daily),
d AS (SELECT c.year, u.FuelSourceDescriptor AS fuel, sum(s.output_mwh) AS o
      FROM fct_summary_daily s LEFT JOIN dim_calendar c ON c.date = s.date::DATE LEFT JOIN dim_duid u ON u.DUID = s.DUID
      GROUP BY 1, 2),
f AS (SELECT c.year, u.FuelSourceDescriptor AS fuel, sum(greatest(s.mw, 0))::DOUBLE / 12 AS g
      FROM fct_summary s CROSS JOIN p LEFT JOIN dim_calendar c ON c.date = s.date::DATE LEFT JOIN dim_duid u ON u.DUID = s.DUID
      WHERE s.date::DATE > p.last GROUP BY 1, 2)
SELECT coalesce(d.year, f.year), coalesce(d.fuel, f.fuel), CASE WHEN d.o IS NULL AND f.g IS NULL THEN NULL ELSE coalesce(d.o, 0) + coalesce(f.g, 0) END AS mwh
FROM d FULL JOIN f ON d.year IS NOT DISTINCT FROM f.year AND d.fuel IS NOT DISTINCT FROM f.fuel
WHERE d.o IS NOT NULL OR f.g IS NOT NULL
