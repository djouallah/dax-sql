-- [Output MWh hourly] by hour over [Month days]: dim_month is not filtered by a column of the fact.
SELECT h.hour, round(sum(h.mwh) / nullif((SELECT sum(days) FROM dim_month), 0), 4)
FROM fct_summary_hourly h GROUP BY h.hour HAVING sum(h.mwh) IS NOT NULL
