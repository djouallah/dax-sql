-- a year and quarter filter is whole quarters: last year's is the same quarter of the year before
WITH q AS (
  SELECT d.d_year AS y, d.d_qoy AS qoy, SUM(cs.cs_quantity) AS qty
  FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk GROUP BY ALL
), g AS (SELECT DISTINCT d_year, d_qoy FROM date_dim)
SELECT g.d_year, g.d_qoy, l.qty AS ly, (COALESCE(c.qty, 0) - l.qty) / l.qty AS yoy
FROM g LEFT JOIN q c ON c.y = g.d_year AND c.qoy = g.d_qoy
JOIN q l ON l.y = g.d_year - 1 AND l.qoy = g.d_qoy
ORDER BY g.d_year, g.d_qoy
