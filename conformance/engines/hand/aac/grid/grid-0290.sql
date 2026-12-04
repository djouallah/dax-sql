SELECT date, round(avg(mw), 4)::DOUBLE / nullif(count(DISTINCT date), 0) AS r FROM fct_summary GROUP BY date
