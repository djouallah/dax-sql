-- The first two products by key; the role hides Price, so it does not come back.
SELECT ProductKey, Name, Color, CategoryKey FROM Product ORDER BY ProductKey LIMIT 2
