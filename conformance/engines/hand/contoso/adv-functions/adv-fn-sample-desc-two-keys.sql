WITH r AS (
  SELECT *, row_number() OVER (ORDER BY Price DESC, Name ASC) - 1 AS i, count(*) OVER () AS n FROM Product
)
SELECT ProductKey, Name, Color, CategoryKey, Price FROM r
WHERE i IN (SELECT round(k * (n - 1) / 1.0) FROM range(2) t(k))
ORDER BY Price DESC
