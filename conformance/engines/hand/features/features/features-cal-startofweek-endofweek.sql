-- 'Date' is on the one side of "Sales Date": VALUES('Date'[Week]) includes its blank row, whose
-- week has no dates, so its start and end are blank. Each week's start is its first date, its end
-- its last date (the ISO Week Calendar's week column is Week).
SELECT w."Week", min(d."Date") AS "start", max(d."Date") AS "end"
FROM (SELECT DISTINCT "Week" FROM "Date" UNION ALL SELECT NULL) w
LEFT JOIN "Date" d ON d."Week" = w."Week"
GROUP BY w."Week"
ORDER BY w."Week" NULLS FIRST
