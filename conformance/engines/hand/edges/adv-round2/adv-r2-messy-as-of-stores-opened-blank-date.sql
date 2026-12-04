-- by year (and Date's blank row, whose last date is blank): the stores opened by the last date of
-- the year, a blank opening date comparing as the earliest; and, strictly, those with a date
WITH y AS (SELECT Year, max("Date") AS d FROM "Date" GROUP BY Year UNION ALL SELECT NULL, NULL),
m AS (
  SELECT y.Year,
    (SELECT NULLIF(COUNT(*), 0) FROM Store WHERE COALESCE(Opened, DATE '1899-12-30') <= COALESCE(y.d, DATE '1899-12-30')) AS open,
    (SELECT NULLIF(COUNT(*), 0) FROM Store WHERE Opened IS NOT NULL AND Opened <= y.d) AS strict
  FROM y)
SELECT * FROM m WHERE open IS NOT NULL OR strict IS NOT NULL
ORDER BY Year NULLS FIRST
