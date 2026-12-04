-- each year's YTD context holds one year: the larger of the archive's file count and 1, every year tied (no fact
-- aggregate, so no ghost year)
SELECT d_year, GREATEST((SELECT COUNT(*) FROM stg_tpcds_archive_log), 1) AS m0
FROM (SELECT DISTINCT d_year FROM date_dim)
