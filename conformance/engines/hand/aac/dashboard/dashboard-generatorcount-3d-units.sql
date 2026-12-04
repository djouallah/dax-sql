-- [Units], 3 days to 2026-08-11 (units): fct_summary[date] filtered, so the distinct DUIDs of the 5-minute rows;
-- rooftop solar left out. None: BLANK.
SELECT NULLIF(count(DISTINCT s.DUID), 0)
FROM fct_summary s LEFT JOIN dim_duid d ON d.DUID = s.DUID
WHERE CAST(s.date AS DATE) >= DATE '2026-08-09' AND CAST(s.date AS DATE) <= DATE '2026-08-11'
  AND s.DUID IN ('HPR1', 'BALDHWF1') AND coalesce(d.FuelSourceDescriptor, '') <> 'Rooftop solar'
