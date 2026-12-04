-- The PY item applies to each measure reference: the previous year's sales, and the average of the
-- previous year's same-month sales over the months that have any.
WITH m AS (SELECT d.Year AS y, d.Month AS mo, sum(sa.Quantity * sa."Net Price") AS a
           FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date" GROUP BY d.Year, d.Month),
yrs AS (SELECT DISTINCT Year AS y FROM "Date")
SELECT * FROM (
  SELECT yrs.y, (SELECT sum(a) FROM m WHERE m.y = yrs.y - 1) AS py, (SELECT avg(a) FROM m WHERE m.y = yrs.y - 1) AS av
  FROM yrs) WHERE py IS NOT NULL OR av IS NOT NULL
ORDER BY y
