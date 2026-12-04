-- RANKX(ALL(Metric[Metric]), [Metric]): in the row context of Metric, [Metric] is the column
-- Metric[Metric] (text); the value ranked is the measure (a number, or blank) in the cell's context,
-- and any text is greater than a number: below every one of the table's rows. The rank is never
-- blank, so every country is there, the blank row of Store too.
WITH metric AS (SELECT * FROM (VALUES ('Amount', 0), ('Quantity', 1), ('Margin', 2)) AS t(metric, ord)),
countries AS (SELECT DISTINCT Country FROM Store UNION SELECT NULL),
c AS (
  SELECT st.Country, SUM(s.Amount) AS amt, SUM(s.Quantity) AS qty, SUM(s.Cost) AS cost
  FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey GROUP BY st.Country
)
SELECT k.Country, m.metric, CASE m.ord WHEN 0 THEN c.amt WHEN 1 THEN c.qty ELSE c.amt - c.cost END AS v,
  (SELECT count(*) FROM metric) + 1 AS rnk
FROM countries AS k CROSS JOIN metric AS m LEFT JOIN c ON c.Country IS NOT DISTINCT FROM k.Country
ORDER BY k.Country IS NOT NULL, lower(k.Country), lower(m.metric)
