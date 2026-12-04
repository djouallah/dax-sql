-- The targets of the cities of the Paris customers.
SELECT sum(Target) FROM CityTarget WHERE City IN (SELECT City FROM Customer WHERE City = 'Paris')
