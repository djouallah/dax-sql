-- per day name, dates not in November (the blank row's blank month name is not November)
SELECT d."Day Name", SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN "Date" AS d ON t."Date" = d."Date"
WHERE lower(COALESCE(d."Month Name", '')) <> lower('November')
GROUP BY d."Day Name"
