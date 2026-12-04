SELECT source_type, count(*) AS files, MAX(archived_at) AS last,
  string_agg(file_stem, ',' ORDER BY archived_at DESC, file_stem ASC) AS stems
FROM stg_tpcds_archive_log GROUP BY ALL ORDER BY source_type
