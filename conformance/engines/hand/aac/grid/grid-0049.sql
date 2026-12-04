SELECT u.TechnologyType, count(DISTINCT f.date) FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
WHERE u.DUID IS NOT NULL AND f.DUID IS NOT NULL GROUP BY u.TechnologyType
