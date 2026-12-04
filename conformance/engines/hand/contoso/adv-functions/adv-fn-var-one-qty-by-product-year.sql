SELECT CASE WHEN count(s.Qty) < 2 THEN -1 ELSE var_samp(s.Qty) END
FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE s.ProductKey = 2 AND d."Year" = 2023
