-- Matrix education x marital status with totals both ways, store and catalog (bill-to) revenue. Sales whose
-- demographics key finds no row are the ghost member: a blank education and marital status.
WITH f AS (
  SELECT cd_education_status AS e, cd_marital_status AS m, ss_ext_sales_price AS sv, NULL::DOUBLE AS cv FROM store_sales LEFT JOIN customer_demographics ON ss_cdemo_sk = cd_demo_sk
  UNION ALL
  SELECT cd_education_status, cd_marital_status, NULL, cs_ext_sales_price FROM catalog_sales LEFT JOIN customer_demographics ON cs_bill_cdemo_sk = cd_demo_sk),
rws AS (SELECT cd_education_status AS e, false AS rt FROM customer_demographics UNION SELECT NULL, false UNION ALL SELECT NULL, true),
cols AS (SELECT cd_marital_status AS m, false AS ct FROM customer_demographics UNION SELECT NULL, false UNION ALL SELECT NULL, true),
core AS (
  SELECT r.e, r.rt, c.m, c.ct, sum(f.sv) AS srev, sum(f.cv) AS crev
  FROM rws r CROSS JOIN cols c JOIN f ON (r.rt OR f.e IS NOT DISTINCT FROM r.e) AND (c.ct OR f.m IS NOT DISTINCT FROM c.m)
  GROUP BY ALL HAVING coalesce(sum(f.sv), sum(f.cv)) IS NOT NULL)
SELECT DISTINCT m, ct FROM core ORDER BY ct, lower(m) NULLS FIRST;
WITH f AS (
  SELECT cd_education_status AS e, cd_marital_status AS m, ss_ext_sales_price AS sv, NULL::DOUBLE AS cv FROM store_sales LEFT JOIN customer_demographics ON ss_cdemo_sk = cd_demo_sk
  UNION ALL
  SELECT cd_education_status, cd_marital_status, NULL, cs_ext_sales_price FROM catalog_sales LEFT JOIN customer_demographics ON cs_bill_cdemo_sk = cd_demo_sk),
rws AS (SELECT cd_education_status AS e, false AS rt FROM customer_demographics UNION SELECT NULL, false UNION ALL SELECT NULL, true),
cols AS (SELECT cd_marital_status AS m, false AS ct FROM customer_demographics UNION SELECT NULL, false UNION ALL SELECT NULL, true),
core AS (
  SELECT r.e, r.rt, c.m, c.ct, sum(f.sv) AS srev, sum(f.cv) AS crev
  FROM rws r CROSS JOIN cols c JOIN f ON (r.rt OR f.e IS NOT DISTINCT FROM r.e) AND (c.ct OR f.m IS NOT DISTINCT FROM c.m)
  GROUP BY ALL HAVING coalesce(sum(f.sv), sum(f.cv)) IS NOT NULL),
seci AS (SELECT m, ct, row_number() OVER (ORDER BY ct, lower(m) NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT m, ct FROM core))
SELECT c.e, c.rt, c.srev, c.crev, s.ix FROM core c JOIN seci s ON s.m IS NOT DISTINCT FROM c.m AND s.ct = c.ct
ORDER BY c.rt DESC, lower(c.e) NULLS FIRST, s.ix
