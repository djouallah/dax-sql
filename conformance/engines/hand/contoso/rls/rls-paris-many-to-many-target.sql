-- Customer's visible cities filter CityTarget over the many-to-many relationship.
SELECT t.City, sum(t.Target) AS t
FROM CityTarget t
WHERE t.City IN (SELECT City FROM Customer WHERE City = 'Paris')
GROUP BY t.City
HAVING sum(t.Target) IS NOT NULL
