-- No row filter: sales and quantity (the Metric parameter's Quantity) by country
SELECT * FROM (
  SELECT st.Country AS country, SUM(s.Amount) AS sales, SUM(s.Quantity) AS qty
  FROM Sales s JOIN Store st USING (StoreKey)
  GROUP BY st.Country
) ORDER BY country IS NOT NULL, lower(country)
