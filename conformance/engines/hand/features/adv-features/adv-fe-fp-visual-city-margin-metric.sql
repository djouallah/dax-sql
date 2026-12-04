-- Margin picked by its fields text: Metric is Margin, per city and in total
WITH r AS (
  SELECT st.City, false AS tot, SUM(s.Amount) - SUM(s.Cost) AS margin
  FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey GROUP BY st.City
  UNION ALL SELECT NULL, true, SUM(Amount) - SUM(Cost) FROM Sales
)
SELECT City, tot, margin, margin AS metric FROM r WHERE margin IS NOT NULL
ORDER BY tot DESC, margin DESC, City IS NOT NULL, lower(City)
