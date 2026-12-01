-- the archive log is related to nothing: every class ties for the top 2, the blank
-- one too (item has its blank row: Direct Lake, the promotion relationship does not rely on integrity)
SELECT DISTINCT i_class, (SELECT NULLIF(COUNT(*), 0) FROM stg_tpcds_archive_log) AS m0 FROM (SELECT i_class FROM item UNION ALL SELECT NULL)
