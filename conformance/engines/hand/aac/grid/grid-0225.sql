SELECT "time", count(DISTINCT "date") AS v FROM fct_summary WHERE "date" >= DATE '2026-08-01' GROUP BY "time"
