SELECT CategoryKey, avg(Price) FROM Product GROUP BY CategoryKey HAVING avg(Price) IS NOT NULL
