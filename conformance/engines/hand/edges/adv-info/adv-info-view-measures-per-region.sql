-- SUMMARIZECOLUMNS(Region[Region], [Measure Count], [Sales Amount]): the count of the model's measures
-- (from the model) is never blank, so every Region value is kept, the blank row of Region (one side of
-- Country) among them; Sales Amount by the Sales -> Store -> Country -> Region chain, a sale whose chain
-- breaks going to the blank row.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
nmeasures AS (SELECT sum(coalesce(json_array_length(t, '$.measures'), 0)) AS n FROM tbl),
regions AS (SELECT DISTINCT Region FROM Region UNION SELECT NULL),
sales AS (
  SELECT r.Region, sum(s.Quantity * s."Unit Price") AS amount
  FROM Sales s
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = c.RegionKey
  GROUP BY r.Region)
SELECT g.Region, n.n, s.amount
FROM regions g CROSS JOIN nmeasures n LEFT JOIN sales s ON s.Region IS NOT DISTINCT FROM g.Region
ORDER BY g.Region NULLS FIRST
