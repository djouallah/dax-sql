-- Country > Store rollup; Sales Local formatted with the country's format (the default when
-- several countries are in context); a blank value formats as an empty text, which keeps the row
WITH st AS (SELECT StoreKey, Store, Country FROM Store UNION ALL SELECT NULL, NULL, NULL),
f AS (SELECT st.Country, st.Store, s.Amount FROM st LEFT JOIN Sales s USING (StoreKey)),
g AS (SELECT Country, Store, grouping(Country) = 1 AS t0, grouping(Store) = 1 AS t1, SUM(Amount)::DOUBLE AS v FROM f GROUP BY ROLLUP (Country, Store))
SELECT Country, Store, t0, t1, v AS sales,
  CASE WHEN v IS NULL THEN ''
       WHEN NOT t0 AND lower(Country) IN ('france', 'germany') THEN format('{:,.2f}', round(v, 2)) || ' €'
       WHEN NOT t0 AND lower(Country) = 'japan' THEN '¥' || format('{:,.0f}', round(v))
       ELSE format('{:,.2f}', round(v, 2)) END AS formatted
FROM g
ORDER BY t0 DESC, Country IS NOT NULL, lower(Country), t1 DESC, Store IS NOT NULL, lower(Store)
