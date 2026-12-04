-- ROW of MAX(fct_summary[date]) and MAX(fct_summary[time]) over the rows of 2026-08-13.
SELECT max(date), max(time) FROM fct_summary WHERE date = DATE '2026-08-13'
