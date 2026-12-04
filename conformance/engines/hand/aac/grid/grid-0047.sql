-- Price seen = AVERAGE(price) over fct_summary, per unit technology; technologies with no rows dropped.
SELECT u.TechnologyType, avg(f.price)::DECIMAL(18,4) FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID
WHERE u.DUID IS NOT NULL GROUP BY u.TechnologyType
