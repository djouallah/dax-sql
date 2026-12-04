-- COUNTROWS sees no brand row (no CALCULATE): the total; one state only (store has no blank row)
-- gives the archive rows. The brands include item's blank row's (the promotion relationship does not rely on integrity)
WITH b AS (SELECT DISTINCT i_brand FROM item UNION SELECT NULL)
SELECT b.i_brand, (SELECT NULLIF(COUNT(*), 0) FROM catalog_sales),
  CASE WHEN (SELECT COUNT(DISTINCT s_state) FROM store) = 1
    THEN (SELECT SUM(row_count) FROM stg_tpcds_archive_log) END
FROM b
