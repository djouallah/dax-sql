-- Days with output = DISTINCTCOUNT(date) per time that has rows
SELECT "time", count(DISTINCT "date") AS v FROM fct_summary GROUP BY "time"
