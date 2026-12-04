SELECT Name, coalesce(try_cast(Color AS DOUBLE), -1) FROM Product ORDER BY Name
