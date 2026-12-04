-- two Fmt items selected: the calculation group applies neither, the measures are their own
SELECT st.Country, SUM(s.Amount) AS local_, SUM(s.Quantity) AS qty
FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
GROUP BY st.Country ORDER BY st.Country IS NOT NULL, lower(st.Country)
