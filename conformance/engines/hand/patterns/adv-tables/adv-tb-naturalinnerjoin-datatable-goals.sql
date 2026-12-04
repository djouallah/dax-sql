-- The goals joined to the categories by name.
WITH g(Category, Goal) AS (VALUES ('Bikes', 100), ('Clothing', 50), ('Other', 1))
SELECT g.Category, g.Goal, c.CategoryKey
FROM g JOIN Category c ON c.Category = g.Category
ORDER BY g.Category COLLATE en_us
