SELECT CategoryKey, count(*) FROM Product GROUP BY CategoryKey HAVING coalesce(avg(Price), 0) > 0
