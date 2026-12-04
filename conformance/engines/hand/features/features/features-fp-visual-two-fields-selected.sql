SELECT p.Category, st.City, grouping(p.Category) = 1 AS t0, grouping(st.City) = 1 AS t1, SUM(s.Amount) AS amount
FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
GROUP BY ROLLUP (p.Category, st.City)
ORDER BY t0 DESC, p.Category IS NOT NULL, lower(p.Category), t1 DESC, st.City IS NOT NULL, lower(st.City)
