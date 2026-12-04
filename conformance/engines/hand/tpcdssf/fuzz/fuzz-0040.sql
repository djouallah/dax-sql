-- tpcdssf: the archive log does not reach date_dim, so no ghost date group.
-- no filter reaches the archive log: its files, for each quarter number (the blank one too, when some sale has
-- no date)
SELECT q.d_qoy, (SELECT NULLIF(COUNT(*), 0) FROM stg_tpcds_archive_log) AS m0
FROM (SELECT DISTINCT d_qoy FROM date_dim) q
WHERE m0 IS NOT NULL
