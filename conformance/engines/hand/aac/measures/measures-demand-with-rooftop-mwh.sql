-- [Demand MWh] per region over 2026-08-07..13 (24 x daily demand up to the newest whole regional
-- day, then the 5-minute demand / 12 to four places), plus rooftop [Generation MWh] of the region.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
lr AS (SELECT max(date) AS d FROM fct_region_daily),
dd AS (SELECT REGIONID AS Region, 24 * sum(demand) AS v FROM fct_region_daily
       WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' GROUP BY 1),
df AS (SELECT r.REGIONID AS Region, round(sum(r.demand) / 12, 4) AS v FROM fct_region r, lr
       WHERE r.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND r.date > lr.d GROUP BY 1),
gd AS (SELECT u.Region, sum(s.output_mwh) AS v FROM fct_summary_daily s JOIN dim_duid u ON u.DUID = s.DUID
       WHERE s.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND u.FuelSourceDescriptor = 'Rooftop solar' GROUP BY 1),
gf AS (SELECT u.Region, CAST(sum(greatest(f.mw, 0)) AS DOUBLE) / 12 AS v FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID, lw
       WHERE f.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND f.date > lw.d AND u.FuelSourceDescriptor = 'Rooftop solar' GROUP BY 1),
m AS (SELECT g.Region,
        CASE WHEN dd.v IS NULL AND df.v IS NULL THEN NULL ELSE coalesce(dd.v, 0) + coalesce(df.v, 0) END AS dem,
        CASE WHEN gd.v IS NULL AND gf.v IS NULL THEN NULL ELSE coalesce(gd.v, 0) + coalesce(gf.v, 0) END AS roof
      FROM dim_region g LEFT JOIN dd ON dd.Region = g.Region LEFT JOIN df ON df.Region = g.Region
      LEFT JOIN gd ON gd.Region = g.Region LEFT JOIN gf ON gf.Region = g.Region)
SELECT Region, dem + coalesce(roof, 0) FROM m WHERE dem IS NOT NULL
