SELECT "Line Number", SUM(Quantity * "Unit Cost") AS v FROM Sales WHERE CurrencyCode IN ('EUR', 'USD') GROUP BY "Line Number"
