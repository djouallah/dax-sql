-- Per Storage: Price seen over fct_summary, and Registered units of the units that have fct_summary rows.
SELECT u.Storage, avg(f.price)::DECIMAL(18,4), count(DISTINCT u.DUID)
FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID WHERE u.DUID IS NOT NULL GROUP BY u.Storage
