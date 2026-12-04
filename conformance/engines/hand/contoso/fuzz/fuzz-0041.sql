-- Sales of the year before each date of the Date table, the dates that exist in it.
SELECT sum(s.Amount) FROM Sales s
WHERE s.OrderDate IN (SELECT d."Date" FROM "Date" d WHERE d."Date" + INTERVAL 1 YEAR IN (SELECT "Date" FROM "Date"))
