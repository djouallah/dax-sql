-- ProductKey and Color are filtered together, as a table of their pairs
SELECT CategoryKey, avg(Price) FROM Product WHERE (ProductKey >= 1 AND ProductKey <= 4) OR coalesce(Color, '') = 'Black' GROUP BY CategoryKey
