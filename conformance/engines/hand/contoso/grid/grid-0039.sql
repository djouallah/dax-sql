SELECT CategoryKey, avg(Price) FROM Product GROUP BY CategoryKey ORDER BY CategoryKey NULLS FIRST
