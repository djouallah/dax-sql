-- Per ship mode type, the catalog page type with the most catalog revenue (blank lowest, ties by type ascending).
WITH t AS (SELECT DISTINCT sm_type FROM ship_mode), p AS (SELECT DISTINCT cp_type FROM catalog_page),
rev AS (
  SELECT t.sm_type, p.cp_type,
    (SELECT sum(cs.cs_ext_sales_price) FROM catalog_sales cs JOIN ship_mode sm ON cs.cs_ship_mode_sk = sm.sm_ship_mode_sk
       JOIN catalog_page cp ON cs.cs_catalog_page_sk = cp.cp_catalog_page_sk
     WHERE sm.sm_type IS NOT DISTINCT FROM t.sm_type AND cp.cp_type IS NOT DISTINCT FROM p.cp_type) AS r
  FROM t CROSS JOIN p)
SELECT sm_type, cp_type FROM rev
QUALIFY row_number() OVER (PARTITION BY sm_type ORDER BY r DESC NULLS LAST, cp_type ASC NULLS FIRST) = 1
ORDER BY sm_type
