SELECT CategoryKey, avg(Price) AS v FROM Product GROUP BY CategoryKey ORDER BY v DESC NULLS LAST, CategoryKey NULLS FIRST
