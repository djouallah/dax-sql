WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
y AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL)
SELECT (SELECT max(Amount) FROM Sales),
  (SELECT length(left(upper(string_agg(coalesce(CAST(Quarter AS VARCHAR), ''), '|' ORDER BY Quarter ASC NULLS FIRST)), 3)) FROM q),
  (SELECT count(*) * 2 FROM y)
