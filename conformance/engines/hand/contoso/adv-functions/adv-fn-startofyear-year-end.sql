WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
l AS (SELECT y.Year, min(d.Date)::DATE AS first, max(d.Date)::DATE AS last FROM y LEFT JOIN "Date" d ON d.Year = y.Year GROUP BY y.Year),
fy AS (SELECT Year, first, last,
  CASE WHEN first > make_date(year(first), 3, 31) THEN make_date(year(first), 4, 1) ELSE make_date(year(first) - 1, 4, 1) END AS fs,
  CASE WHEN last > make_date(year(last), 3, 31) THEN make_date(year(last) + 1, 3, 31) ELSE make_date(year(last), 3, 31) END AS fe
  FROM l)
SELECT fy.Year,
  (SELECT min(Date) FROM "Date" WHERE Date >= fs AND Date < fs + INTERVAL 1 YEAR),
  (SELECT max(Date) FROM "Date" WHERE Date > fe - INTERVAL 1 YEAR AND Date <= fe)
FROM fy ORDER BY fy.Year NULLS FIRST
