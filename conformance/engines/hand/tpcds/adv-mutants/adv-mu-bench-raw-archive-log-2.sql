-- the source-type filter replaces the row's: the rows of "fact" in any case; the hours of all the times (no context transition)
SELECT t.source_type,
  (SELECT NULLIF(count(*), 0) FROM stg_tpcds_archive_log WHERE lower(source_type) = 'fact') AS facts,
  (SELECT string_agg(CAST(hour(a) AS VARCHAR), ',' ORDER BY a) FROM (SELECT DISTINCT archived_at AS a FROM stg_tpcds_archive_log)) AS hours
FROM (SELECT DISTINCT source_type FROM stg_tpcds_archive_log) t
ORDER BY t.source_type
