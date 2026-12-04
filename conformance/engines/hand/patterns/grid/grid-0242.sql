SELECT NULLIF(COUNT(*), 0) AS v FROM Sales AS s JOIN Currency AS c ON s.CurrencyCode = c.CurrencyCode WHERE c.CurrencyCode IS NOT NULL
