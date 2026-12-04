-- Per Owner (every group of dim_duid): Days with output over fct_summary, Output MWh hourly over fct_summary_hourly.
WITH o AS (SELECT DISTINCT Owner FROM dim_duid),
x AS (SELECT u.Owner, count(DISTINCT f.date) AS d FROM fct_summary f JOIN dim_duid u ON u.DUID = f.DUID GROUP BY u.Owner),
y AS (SELECT u.Owner, sum(h.mwh) AS m FROM fct_summary_hourly h JOIN dim_duid u ON u.DUID = h.DUID GROUP BY u.Owner)
SELECT o.Owner, x.d, y.m FROM o LEFT JOIN x ON x.Owner IS NOT DISTINCT FROM o.Owner LEFT JOIN y ON y.Owner IS NOT DISTINCT FROM o.Owner
