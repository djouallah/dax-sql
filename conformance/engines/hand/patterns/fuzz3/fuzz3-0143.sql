-- Countries of Customer plus its blank row; COUNTROWS(UNION(VALUES(Product), VALUES(Product))) =
-- 2 * (products + Product's blank row), unfiltered by Customer. TOPN 5 by m0 DESC, Country ASC.
WITH c AS (
  SELECT DISTINCT Country FROM Customer UNION ALL SELECT NULL
), r AS (
  SELECT Country, 2 * ((SELECT count(DISTINCT Product) FROM Product) + 1) AS m0 FROM c
)
SELECT Country, m0 FROM r ORDER BY m0 DESC, Country ASC NULLS FIRST LIMIT 5
