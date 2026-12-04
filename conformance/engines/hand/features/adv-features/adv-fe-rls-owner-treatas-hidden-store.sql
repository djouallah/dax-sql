-- Owner ('*' stores): a filter on a hidden store finds no sales and no row
WITH st AS (SELECT * FROM Store WHERE "Owner UPN" = '*'),
s AS (SELECT s.*, st.Store FROM Sales s JOIN st USING (StoreKey))
SELECT COALESCE((SELECT SUM(Amount) FROM s WHERE lower(Store) = 'paris rivoli'), 0) AS hidden,
  (SELECT SUM(Amount) FROM s WHERE lower(Store) = 'lyon centre') AS kept,
  (SELECT COUNT(*) FROM st WHERE lower(Store) = 'paris rivoli') AS hidden_rows,
  (SELECT COUNT(*) FROM s WHERE StoreKey = 1) AS sales_rows_paris
