SELECT CurrencyCode, SUM(Quantity * "Net Price") AS v FROM Sales WHERE CustomerKey < 50 AND "Order Number" BETWEEN 1 AND 430 GROUP BY CurrencyCode
