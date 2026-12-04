SELECT o.Currency, SUM(f.Quantity * f."Net Price") AS v FROM Sales AS f LEFT JOIN Currency AS o ON f.CurrencyCode = o.CurrencyCode GROUP BY o.Currency
