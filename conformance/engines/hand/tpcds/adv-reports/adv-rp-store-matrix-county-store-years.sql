-- County > store name (rows) x year (columns), subtotals both ways: revenue and distinct customers.
-- Fact rows whose store or date key finds no row form that dimension's ghost member (blank columns);
-- DISTINCTCOUNT counts a blank customer key as a value.
WITH f AS (SELECT s_county, s_store_name, d_year, ss_ext_sales_price AS rev, ss_customer_sk
           FROM store_sales LEFT JOIN store ON ss_store_sk = s_store_sk LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
core AS (SELECT s_county, s_store_name, d_year, grouping(s_county) = 1 AS gtr, grouping(s_store_name) = 1 AS dm1,
                grouping(d_year) = 1 AS gtc, sum(rev) AS rev, count(DISTINCT ss_customer_sk) + max(CASE WHEN ss_customer_sk IS NULL THEN 1 ELSE 0 END) AS dc
         FROM f GROUP BY ROLLUP (s_county, s_store_name), ROLLUP (d_year))
SELECT DISTINCT d_year, gtc FROM core ORDER BY gtc, d_year NULLS FIRST;
WITH f AS (SELECT s_county, s_store_name, d_year, ss_ext_sales_price AS rev, ss_customer_sk
           FROM store_sales LEFT JOIN store ON ss_store_sk = s_store_sk LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
core AS (SELECT s_county, s_store_name, d_year, grouping(s_county) = 1 AS gtr, grouping(s_store_name) = 1 AS dm1,
                grouping(d_year) = 1 AS gtc, sum(rev) AS rev, count(DISTINCT ss_customer_sk) + max(CASE WHEN ss_customer_sk IS NULL THEN 1 ELSE 0 END) AS dc
         FROM f GROUP BY ROLLUP (s_county, s_store_name), ROLLUP (d_year)),
sec AS (SELECT d_year, gtc, row_number() OVER (ORDER BY gtc, d_year NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT d_year, gtc FROM core))
SELECT k.s_county, k.gtr, k.s_store_name, k.dm1, k.rev, k.dc, sec.ix
FROM core k JOIN sec ON sec.d_year IS NOT DISTINCT FROM k.d_year AND sec.gtc = k.gtc
ORDER BY k.gtr DESC, lower(k.s_county) NULLS FIRST, k.dm1 DESC, lower(k.s_store_name) NULLS FIRST, sec.ix
