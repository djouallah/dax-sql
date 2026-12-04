-- colors of Fabrikam's products, less the empty text
SELECT DISTINCT Color FROM Product WHERE lower(Brand) = 'fabrikam' AND Color IS DISTINCT FROM ''
ORDER BY Color NULLS FIRST
