SELECT o.Currency, SUM(f.Quantity) AS v FROM Sales AS f LEFT JOIN Currency AS o ON f.CurrencyCode = o.CurrencyCode WHERE f.ProductKey <> 19 GROUP BY o.Currency
