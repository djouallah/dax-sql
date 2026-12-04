WITH ra AS (SELECT p.Name, grouping(p.Name) AS g, sum(r.ReturnQty) AS r FROM Returns r LEFT JOIN Product p ON p.ProductKey = r.ProductKey GROUP BY ROLLUP (p.Name)),
sg AS (SELECT p.Name, grouping(p.Name) AS g, sum(s.Amount) AS s FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ROLLUP (p.Name)),
j AS (SELECT coalesce(sg.Name, ra.Name) AS name, coalesce(sg.g, ra.g) = 1 AS t, sg.s, ra.r
  FROM sg FULL JOIN ra ON sg.Name IS NOT DISTINCT FROM ra.Name AND sg.g = ra.g
  WHERE sg.s IS NOT NULL OR ra.r IS NOT NULL)
SELECT avg(r) OVER (PARTITION BY t ORDER BY name NULLS FIRST ROWS BETWEEN 1 PRECEDING AND CURRENT ROW), name, t, s, r, false
FROM j ORDER BY t, name NULLS FIRST
