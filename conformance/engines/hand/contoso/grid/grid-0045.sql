SELECT CategoryKey, count(*) FROM Product WHERE NOT (coalesce(Name, '') = 'Road Bike') GROUP BY CategoryKey
