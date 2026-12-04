-- Color and ProductKey are filtered together, as a table of their pairs
SELECT ProductKey, count(*) FROM Product
WHERE NOT (coalesce(Color, '') = 'Black') OR (ProductKey >= 1 AND ProductKey <= 1) GROUP BY ProductKey
