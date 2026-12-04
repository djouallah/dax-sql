-- VARX.S over customers of [Quantity]; customers without sales (blank) are skipped.
SELECT var_samp(q) FROM (SELECT (SELECT sum(s.Qty) FROM Sales s WHERE s.CustomerKey = c.CustomerKey) AS q FROM Customer c)
