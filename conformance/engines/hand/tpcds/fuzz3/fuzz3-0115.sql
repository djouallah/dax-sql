-- the archive log is related to nothing: its files for every category, the blank one
-- too (item has its blank row: Direct Lake, the promotion relationship does not rely on integrity)
SELECT DISTINCT i_category, (SELECT NULLIF(COUNT(*), 0) FROM stg_tpcds_archive_log) AS m0 FROM (SELECT i_category FROM item UNION ALL SELECT NULL)
