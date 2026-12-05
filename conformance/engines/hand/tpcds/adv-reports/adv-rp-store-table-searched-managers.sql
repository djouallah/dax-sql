-- Stores whose manager's name contains "br": revenue and its change over the same dates a year before, and the total.
-- With no date filter the dates in context are all of date_dim; a year back is the dates that a year later are in context (whole months: 29 February counts too).
-- Fact rows whose date key finds no date row (the date ghost member) count in the revenue, not in last year's.
WITH d AS (SELECT d_date FROM date_dim),
ly AS (SELECT d_date FROM date_dim WHERE d_date + INTERVAL 1 YEAR IN (SELECT d_date FROM d)),
f AS (SELECT s_store_name, d_date, ss_ext_sales_price AS rev
      FROM store_sales JOIN store ON ss_store_sk = s_store_sk LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
      WHERE contains(lower(s_manager), 'br')),
core AS (
  SELECT s_store_name, grouping(s_store_name) = 1 AS gt, sum(rev) AS rev,
         sum(rev) FILTER (WHERE d_date IN (SELECT d_date FROM ly)) AS rly
  FROM f GROUP BY ROLLUP (s_store_name))
SELECT s_store_name, gt, rev, CASE WHEN coalesce(rly, 0) <> 0 THEN (coalesce(rev, 0) - rly) / rly END AS yoy
FROM core
WHERE rev IS NOT NULL OR rly IS NOT NULL
ORDER BY gt DESC, lower(s_store_name) NULLS FIRST
