-- ROW: one row, blank when no unit is in range (a blank longitude is 0, out of range)
SELECT sum(RegCapMW) AS v FROM dim_duid WHERE longitude >= 116.3075 AND longitude <= 138.5181
