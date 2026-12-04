SELECT time, sum(greatest(mw, 0)) FROM fct_summary WHERE date = DATE '2026-08-12' GROUP BY time
