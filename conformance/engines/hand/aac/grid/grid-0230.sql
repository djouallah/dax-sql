SELECT "date", count(DISTINCT "date") AS v FROM fct_summary GROUP BY "date" HAVING avg(mw) IS NOT NULL
