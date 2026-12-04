SELECT u.TechnologyType, f.date, avg(f.mw)::DECIMAL(18,4) FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
WHERE u.DUID IS NOT NULL GROUP BY u.TechnologyType, f.date
