-- ORDER BY v DESC (blank smallest: last), then time (blank first)
SELECT "time", count(DISTINCT "date") AS v FROM fct_summary GROUP BY "time"
ORDER BY v DESC NULLS LAST, "time" NULLS FIRST
