SELECT Quantity, COUNT(DISTINCT ProductKey) AS v FROM Sales WHERE "Net Price" = 34.04 AND CurrencyCode = 'EUR' GROUP BY Quantity
