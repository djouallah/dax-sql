SELECT CategoryKey, avg(Price) FROM Product WHERE Price = 800 AND coalesce(Name, '') <> 'Road Bike' GROUP BY CategoryKey
