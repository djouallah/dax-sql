-- Week names of week year 2025, by name descending and by week descending
SELECT
  (SELECT string_agg("Week Name", ',' ORDER BY lower("Week Name") DESC) FROM (SELECT DISTINCT "Week Name" FROM "Date" WHERE "Week Year" = 2025)) AS by_name,
  (SELECT string_agg("Week Name", ',' ORDER BY "Week" DESC) FROM (SELECT DISTINCT "Week Name", "Week" FROM "Date" WHERE "Week Year" = 2025)) AS by_week
