-- All measures IGNOREd: the single row is kept whatever its values.
SELECT max(archived_at), nullif(count(*), 0), sum(row_count) FROM stg_tpcds_archive_log
