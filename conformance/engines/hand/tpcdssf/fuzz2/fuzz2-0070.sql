-- The years whose archive rows are not 0 (the archive is not filtered by dates): all of the date table's years
-- or none (the ghost date, a sale whose date key finds no row, is not among them: the archive does not reach
-- date_dim). Then the promotion names (no ghost: its IF is blank there) whose store revenue for the group is
-- past 1. Groups: the status pairs whose marital status is not "S"; no ghost pair (an IF(ISBLANK) count does not
-- make the group appear).
WITH s AS (
  SELECT ss.ss_cdemo_sk, p.p_promo_name, ss.ss_ext_sales_price
  FROM store_sales ss
  JOIN promotion p ON p.p_promo_sk = ss.ss_promo_sk
  JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  WHERE (SELECT ABS(COALESCE(SUM(row_count), 0)) FROM stg_tpcds_archive_log) > 0),
r AS (
  SELECT cd.cd_marital_status, cd.cd_education_status, s.p_promo_name, SUM(s.ss_ext_sales_price) AS rev
  FROM s JOIN customer_demographics cd ON cd.cd_demo_sk = s.ss_cdemo_sk
  GROUP BY ALL),
n AS (
  SELECT cd_marital_status, cd_education_status, NULLIF(COUNT(*) FILTER (WHERE rev > 1), 0) AS m0
  FROM r GROUP BY ALL)
SELECT g.cd_marital_status, g.cd_education_status, n.m0
FROM (SELECT DISTINCT cd_marital_status, cd_education_status FROM customer_demographics WHERE COALESCE(cd_marital_status, '') <> 'S') g
JOIN n ON n.cd_marital_status IS NOT DISTINCT FROM g.cd_marital_status AND n.cd_education_status IS NOT DISTINCT FROM g.cd_education_status
WHERE n.m0 IS NOT NULL
