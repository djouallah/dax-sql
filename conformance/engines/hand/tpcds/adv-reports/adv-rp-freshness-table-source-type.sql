SELECT source_type, grouping(source_type) = 1, count(*), sum(row_count), min(archived_at), max(archived_at)
FROM stg_tpcds_archive_log
GROUP BY ROLLUP (source_type)
ORDER BY grouping(source_type) DESC, lower(source_type) NULLS FIRST
