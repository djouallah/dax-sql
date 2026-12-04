-- [Units] per region, window 7-13 Aug: distinct DUIDs of fct_summary_daily united with fct_summary's
-- after the newest whole day, rooftop solar left out (a blank fuel kept)
WITH last AS (SELECT max(date) AS d FROM fct_summary_daily),
ids AS (SELECT DUID FROM fct_summary_daily WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'
        UNION
        SELECT DUID FROM fct_summary WHERE date > (SELECT d FROM last) AND date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13')
SELECT d.Region, count(DISTINCT ids.DUID) FROM ids JOIN dim_duid d ON d.DUID = ids.DUID
WHERE coalesce(d.FuelSourceDescriptor, '') <> 'Rooftop solar'
GROUP BY ALL
