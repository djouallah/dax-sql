SELECT coalesce((SELECT stddev_samp(Qty) FROM Sales WHERE Qty = 5), -1)
