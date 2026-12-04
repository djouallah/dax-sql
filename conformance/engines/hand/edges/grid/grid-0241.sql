-- months of the targets of store ZZZ-00 (Date rows only: not the blank row)
SELECT d."Month", SUM(t.Target) AS v
FROM Target AS t
JOIN "Date" AS d ON t."Date" = d."Date"
WHERE lower(t.StoreKey) = lower('ZZZ-00')
GROUP BY d."Month"
