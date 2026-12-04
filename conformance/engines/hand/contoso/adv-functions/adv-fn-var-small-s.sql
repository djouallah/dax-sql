SELECT CASE WHEN count(Qty) < 2 THEN -1 ELSE var_samp(Qty) END FROM Sales WHERE Qty = 5
