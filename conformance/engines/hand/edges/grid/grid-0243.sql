-- total target over targets on a Date row
SELECT SUM(t.Target) AS v
FROM Target AS t
JOIN "Date" AS d ON t."Date" = d."Date"
