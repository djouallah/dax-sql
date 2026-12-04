SELECT SUM(s.Quantity * s."Net Price") AS v FROM Sales AS s JOIN Currency AS c ON s.CurrencyCode = c.CurrencyCode WHERE c.CurrencyCode IS NOT NULL
