-- In SUMMARIZE the group's Sales rows stay a filter under ALL('Date'): the year's sales; in
-- ADDCOLUMNS only Date[Year] is filtered, which ALL('Date') removes: all sales.
WITH s AS (SELECT d.Year, sa.Quantity * sa."Net Price" AS a FROM Sales sa JOIN "Date" d ON d."Date" = sa."Order Date")
SELECT Year, sum(a), (SELECT sum(a) FROM s) FROM s GROUP BY Year ORDER BY Year
