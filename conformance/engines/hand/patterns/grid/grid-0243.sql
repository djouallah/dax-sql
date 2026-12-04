SELECT c.Currency, COUNT(*) AS v FROM Sales AS s JOIN Currency AS c ON s.CurrencyCode = c.CurrencyCode WHERE c.CurrencyCode IS NOT NULL GROUP BY c.Currency
