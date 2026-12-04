-- Owner ('*' stores): Metric with Amount picked is Sales Amount; by country with a total
WITH st AS (SELECT * FROM Store WHERE "Owner UPN" = '*'),
f AS (SELECT st.Country, s.Amount, s.Quantity FROM st JOIN Sales s USING (StoreKey))
SELECT * FROM (
  SELECT Country, grouping(Country) = 1 AS t, SUM(Amount) AS metric, SUM(Quantity) AS qty FROM f GROUP BY ROLLUP (Country)
) ORDER BY t DESC, Country IS NOT NULL, lower(Country)
