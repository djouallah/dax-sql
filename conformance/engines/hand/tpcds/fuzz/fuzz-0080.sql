-- COUNTROWS sees no brand row (no CALCULATE): the total; one state only (sales of no store add
-- store's blank row, a blank state) gives the archive rows. The brands include item's blank row's.
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity)
WITH b AS (
  SELECT DISTINCT i_brand FROM item
  UNION
  SELECT NULL
)
SELECT b.i_brand, (SELECT NULLIF(COUNT(*), 0) FROM catalog_sales),
  CASE WHEN (SELECT COUNT(DISTINCT s_state) + (COUNT(*) > COUNT(s_state) OR EXISTS (SELECT 1 FROM store_sales
        WHERE ss_store_sk IS NULL OR ss_store_sk NOT IN (SELECT s_store_sk FROM store)))::INT FROM store) = 1
    THEN (SELECT SUM(row_count) FROM stg_tpcds_archive_log) END
FROM b
