-- No grouping: HASONEVALUE(Date[Month]) holds only when the Date table has one month (with its
-- blank row, more than one); else blank, and a SUMMARIZECOLUMNS whose measures are all blank has no row.
WITH ship AS (SELECT sum(s.Amount) AS amt FROM Sales s WHERE s.ShipDate IN (SELECT Date FROM "Date")),
     v AS (SELECT CASE WHEN (SELECT count(*) FROM (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL)) = 1
                       THEN greatest(coalesce((SELECT amt FROM ship), 0),
                                     (SELECT count(DISTINCT City) FROM Customer)) END AS v)
SELECT v FROM v WHERE v IS NOT NULL
