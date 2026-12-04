-- years and the Date table's blank row; [Total Cost] by the order date's year
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL)
SELECT y.Year,
  (SELECT sum(s.Quantity * s."Unit Cost") FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date"
   WHERE d.Year IS NOT DISTINCT FROM y.Year)
FROM y
