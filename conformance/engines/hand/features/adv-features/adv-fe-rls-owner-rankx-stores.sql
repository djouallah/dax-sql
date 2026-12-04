-- Owner ('*' stores): ALL(Store[Store]) is the visible stores; rank by sales among them
WITH st AS (SELECT * FROM Store WHERE "Owner UPN" = '*'),
g AS (SELECT st.Store, SUM(s.Amount) AS sales FROM st LEFT JOIN Sales s USING (StoreKey) GROUP BY ALL)
SELECT Store, sales, RANK() OVER (ORDER BY COALESCE(sales, 0) DESC) AS rnk, (SELECT COUNT(*) FROM st) AS all_count
FROM g ORDER BY Store IS NOT NULL, lower(Store)
