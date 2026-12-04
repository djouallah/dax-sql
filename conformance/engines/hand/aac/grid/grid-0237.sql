SELECT "time", count(DISTINCT "date") AS v FROM fct_summary
WHERE "date" IS NULL OR "date" <> DATE '2026-08-10' GROUP BY "time"
