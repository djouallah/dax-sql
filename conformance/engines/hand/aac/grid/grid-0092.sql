-- ROW: one row, blank when no unit matches
SELECT nullif(count(*), 0) AS v FROM dim_duid
WHERE Owner IN ('Stanwell Corporation Limited', 'AGL SA Generation Pty Limited')
