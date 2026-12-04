-- Each month (with the blank row): the distinct quarters of all dates (no context transition), and
-- the customers to date (Date does not reach Customer).
WITH m AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL)
SELECT m."Month", (SELECT count(DISTINCT Quarter) FROM "Date"), (SELECT count(*) FROM Customer) FROM m
