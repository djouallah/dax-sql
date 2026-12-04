-- ROW: one row, blank when no unit matches
SELECT (SELECT nullif(count(*), 0) FROM dim_duid WHERE latitude = -38.2558) AS v
