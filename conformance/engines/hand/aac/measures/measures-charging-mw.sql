SELECT time, sum(least(mw, 0)) FROM fct_summary WHERE date = DATE '2026-08-12' GROUP BY time
