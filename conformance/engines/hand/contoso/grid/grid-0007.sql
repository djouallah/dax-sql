-- Name and Color are filtered together, as a table of their pairs
SELECT ProductKey, avg(Price) FROM Product WHERE coalesce(Name, '') <> 'Helmet' OR coalesce(Color, '') = 'Red' GROUP BY ProductKey
