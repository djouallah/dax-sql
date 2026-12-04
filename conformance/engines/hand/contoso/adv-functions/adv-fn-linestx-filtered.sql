WITH s AS (SELECT Amount::DOUBLE / Qty y, Qty::DOUBLE x FROM Sales WHERE ProductKey <> 1)
SELECT regr_slope(y, x), regr_intercept(y, x), regr_r2(y, x) / (1 - regr_r2(y, x)) * (count(*) - 2) FROM s
