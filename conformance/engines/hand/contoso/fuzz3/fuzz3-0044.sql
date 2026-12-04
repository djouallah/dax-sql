-- No month filter: HASONEVALUE(Date[Month]) is false, the IF blank, the FILTER empty: every customer's count blank.
-- Top 3 customers (blank row first) by it.
WITH custs AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
hov AS (SELECT count(DISTINCT "Month") = 1 AS one FROM "Date"),
r AS (SELECT c.Customer,
  (SELECT NULLIF(count(*), 0) FROM (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL) pr, hov
   WHERE hov.one AND (SELECT count(*) FROM Customer cu WHERE cu.Customer IS NOT DISTINCT FROM c.Customer) > 100) AS m0
  FROM custs c)
SELECT * FROM r ORDER BY m0 DESC NULLS LAST, Customer ASC NULLS FIRST LIMIT 3
