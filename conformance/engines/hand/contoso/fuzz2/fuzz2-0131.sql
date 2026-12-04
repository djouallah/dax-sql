-- No grouping: HASONEVALUE(Date[Month]) holds only when the Date table has one month (with its
-- blank row, more than one); else blank, and a SUMMARIZECOLUMNS whose measures are all blank has no row.
SELECT v FROM (
  SELECT CASE WHEN (SELECT count(*) FROM (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL)) = 1
              THEN (SELECT avg(Amount) FROM Sales) END AS v)
WHERE v IS NOT NULL
