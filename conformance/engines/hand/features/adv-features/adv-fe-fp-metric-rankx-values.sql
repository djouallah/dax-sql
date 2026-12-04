-- In the row context of Metric (ALL(Metric[Metric])), [Metric] names the column Metric[Metric], not
-- the measure: the values listed are the metrics' own names. "values" is never blank, so every
-- country is there, the blank row of Store (one side of Sales Store) too.
WITH metric AS (SELECT * FROM (VALUES ('Amount', 0), ('Quantity', 1), ('Margin', 2)) AS t(metric, ord)),
countries AS (SELECT DISTINCT Country FROM Store UNION SELECT NULL),
c AS (
  SELECT st.Country, SUM(s.Amount) AS amt, SUM(s.Quantity) AS qty, SUM(s.Cost) AS cost
  FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey GROUP BY st.Country
)
SELECT k.Country, m.metric, CASE m.ord WHEN 0 THEN c.amt WHEN 1 THEN c.qty ELSE c.amt - c.cost END AS v,
  (SELECT string_agg(metric || '=' || metric, ',' ORDER BY lower(metric)) FROM metric) AS vals,
  m.ord
FROM countries AS k CROSS JOIN metric AS m LEFT JOIN c ON c.Country IS NOT DISTINCT FROM k.Country
ORDER BY k.Country IS NOT NULL, lower(k.Country), lower(m.metric)
