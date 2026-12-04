-- Per product: SIN(price / 100), ATAN(price), DEGREES(price / 100).
SELECT Name, sin(Price / 100), atan(Price), degrees(Price / 100) FROM Product ORDER BY Name
