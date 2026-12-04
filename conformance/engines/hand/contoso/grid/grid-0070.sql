SELECT Color, count(*) AS v FROM Product GROUP BY Color UNION ALL SELECT NULL, count(*) FROM Product ORDER BY Color IS NULL, Color
