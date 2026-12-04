-- No context transition: AVERAGE('Budget'[Budget]) is the overall average for every month of
-- VALUES('Date'[Month]) (its blank row too), summed; the same for every gender; TOPN 1 keeps the ties.
WITH g AS (SELECT DISTINCT Gender FROM Customer UNION ALL SELECT NULL),
     m AS (SELECT DISTINCT Month FROM "Date" UNION ALL SELECT NULL),
     a AS (SELECT CAST(sum(Budget) / count(Budget) AS DECIMAL(18,4)) AS avg FROM Budget),
     v AS (SELECT (SELECT count(*) FROM m) * a.avg AS m0 FROM a)
SELECT g.Gender, v.m0 FROM g, v
