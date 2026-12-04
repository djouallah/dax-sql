SELECT Color, CASE WHEN count(DISTINCT Name) = 1 THEN min(Name) ELSE 'many' END FROM Product GROUP BY Color
