-- the archive log is related to nothing: its rows for every color
-- item has its blank row (Direct Lake: the promotion relationship does not rely on integrity)
SELECT c.i_color, a.n
FROM (SELECT DISTINCT i_color FROM item UNION SELECT NULL) c
CROSS JOIN (SELECT NULLIF(COUNT(*), 0) AS n FROM stg_tpcds_archive_log) a
WHERE a.n IS NOT NULL
