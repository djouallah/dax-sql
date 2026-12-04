SELECT ProductKey, count(*) FROM Product WHERE Name IN ('Mountain Bike', 'Helmet') AND ProductKey IS NOT NULL GROUP BY ProductKey
