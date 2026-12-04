-- Each month (blank too): Month = 1 replaces the month's filter, so the returns of January on every row.
WITH m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL)
SELECT m.Month, (SELECT nullif(count(*), 0) FROM Returns x JOIN "Date" d ON d."Date" = x."Date" WHERE d.Month = 1) FROM m
