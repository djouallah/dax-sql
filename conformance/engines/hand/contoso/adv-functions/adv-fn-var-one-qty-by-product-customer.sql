-- VAR.S of one row divides by zero: the error, caught, is -1.
SELECT CASE WHEN count(Qty) < 2 THEN -1 ELSE var_samp(Qty) END FROM Sales WHERE ProductKey = 2 AND CustomerKey = 2
