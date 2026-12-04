-- Least squares of amount over quantity across the sales rows: slope, intercept, R squared.
SELECT regr_slope(Amount::DOUBLE, Qty::DOUBLE), regr_intercept(Amount::DOUBLE, Qty::DOUBLE), regr_r2(Amount::DOUBLE, Qty::DOUBLE) FROM Sales
