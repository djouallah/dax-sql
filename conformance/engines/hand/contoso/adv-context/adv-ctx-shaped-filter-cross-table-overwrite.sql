-- Pairs (color, year); an inner filter on the year replaces the year of the pairs (their colors
-- stay), KEEPFILTERS intersects, ALL(color) leaves their years.
WITH pairs(Color, Year) AS (VALUES ('Red', 2023), ('Black', 2024)),
f AS (SELECT s.Amount, p.Color, d.Year FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
      LEFT JOIN "Date" d ON d.Date = s.OrderDate)
SELECT (SELECT sum(Amount) FROM f WHERE (Color, Year) IN (SELECT (Color, Year) FROM pairs)),
       (SELECT sum(Amount) FROM f WHERE Color IN (SELECT Color FROM pairs) AND Year = 2024),
       (SELECT sum(Amount) FROM f WHERE (Color, Year) IN (SELECT (Color, Year) FROM pairs) AND Year = 2024),
       (SELECT sum(Amount) FROM f WHERE Year IN (SELECT Year FROM pairs))
