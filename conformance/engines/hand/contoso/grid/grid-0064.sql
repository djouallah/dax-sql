SELECT (SELECT avg(Price) FROM Product WHERE coalesce(Color,'') <> 'Blue')
