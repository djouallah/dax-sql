-- France role: French customers only. Per (Country, Gender): the average over customers with more
-- than one order date of (last - first) days / (order dates - 1); distinct customers
WITH s AS (
  SELECT k.Country, k.Gender, s.CustomerKey, s."Order Date" AS d
  FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey WHERE k.Country = 'France'
),
c AS (
  SELECT Country, Gender, CustomerKey, count(DISTINCT d) AS n, date_diff('day', min(d), max(d)) AS days
  FROM s GROUP BY ALL
)
SELECT Country, Gender, AVG(CASE WHEN n > 1 THEN days / (n - 1) END), COUNT(*)
FROM c GROUP BY ALL ORDER BY Country, Gender
