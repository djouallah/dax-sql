SELECT ProductKey, count(*) FROM Product WHERE NOT (coalesce(CategoryKey, 0) = 1) GROUP BY ProductKey
