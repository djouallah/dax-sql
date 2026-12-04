SELECT regr_slope(Amount::DOUBLE, Qty), regr_intercept(Amount::DOUBLE, Qty), regr_r2(Amount::DOUBLE, Qty), count(*) - 2 FROM Sales
