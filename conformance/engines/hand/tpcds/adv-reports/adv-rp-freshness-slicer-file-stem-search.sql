-- SEARCH is case-insensitive: file stems containing "sales".
SELECT file_stem, source_type, count(*), sum(row_count)
FROM stg_tpcds_archive_log
WHERE position('sales' IN lower(file_stem)) >= 1
GROUP BY file_stem, source_type
ORDER BY lower(file_stem) NULLS FIRST, lower(source_type) NULLS FIRST
