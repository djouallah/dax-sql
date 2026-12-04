-- By week: the first and last day names (alphabetically) with sales, and the sales of the last
WITH d AS (SELECT d."Week", d."Day Name", SUM(x.Amount) AS amt FROM "Date" d LEFT JOIN Sales x USING ("Date") GROUP BY ALL),
r AS (SELECT "Week",
  arg_min("Day Name", lower("Day Name")) FILTER (WHERE amt IS NOT NULL) AS first,
  arg_max("Day Name", lower("Day Name")) FILTER (WHERE amt IS NOT NULL) AS last,
  arg_max(amt, lower("Day Name")) FILTER (WHERE amt IS NOT NULL) AS last_value
  FROM d GROUP BY "Week")
SELECT * FROM r WHERE COALESCE(first, last, last_value::VARCHAR) IS NOT NULL ORDER BY "Week"
