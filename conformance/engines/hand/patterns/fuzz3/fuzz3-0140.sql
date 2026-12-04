-- Cities of Customer plus its blank row; DISTINCTCOUNT('Date'[Year]) is the same for each (Customer
-- does not filter Date). TOPN 5 by m0 DESC, City ASC (blank first).
WITH c AS (
  SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL
), r AS (
  SELECT City, (SELECT count(DISTINCT "Year") FROM "Date") AS m0 FROM c
)
SELECT City, m0 FROM r ORDER BY m0 DESC, City ASC NULLS FIRST LIMIT 5
