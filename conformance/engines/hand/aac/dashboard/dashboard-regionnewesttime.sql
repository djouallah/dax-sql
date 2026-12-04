-- MAX(fct_region[time]) on the day; ROW gives one row, blank when the day has none.
SELECT (SELECT max(time) FROM fct_region WHERE date = DATE '2026-08-13') AS time
