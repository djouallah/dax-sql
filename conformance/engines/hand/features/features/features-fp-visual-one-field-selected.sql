-- per country with a grand total; the filter on the parameter's table filters no sales
SELECT st.Country, grouping(st.Country) = 1 AS t0, SUM(s.Amount) AS amount, SUM(s.Quantity) AS qty
FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
GROUP BY ROLLUP (st.Country)
ORDER BY t0 DESC, st.Country IS NOT NULL, lower(st.Country)
