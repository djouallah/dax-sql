-- [Unshipped Lines]: the sales lines with a blank ship date, rounded to 2 places (blank when none)
SELECT round(nullif(count(*) FILTER (WHERE "Ship Date" IS NULL), 0), 2) FROM Sales
