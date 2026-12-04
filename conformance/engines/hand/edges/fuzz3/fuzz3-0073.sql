-- TOPN(2, SUMMARIZECOLUMNS(Product[Brand], [Sales YTD]), [m0], ASC): with no date filter, DATESYTD
-- is Jan 1 of the last date's year to the last date; by brand (blank for a product with no brand
-- and for Sales' unmatched product keys); brands with no sales in that range dropped.
WITH ytd AS (SELECT make_date(year(max("Date")), 1, 1) AS d0, max("Date") AS d1 FROM "Date"),
r AS (
  SELECT p."Brand" AS brand, sum(f."Quantity" * f."Unit Price") AS m0
  FROM Sales f LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  JOIN "Date" d ON d."Date" = f."Order Date", ytd
  WHERE d."Date" BETWEEN ytd.d0 AND ytd.d1
  GROUP BY ALL
)
SELECT brand, m0 FROM r WHERE m0 <= (SELECT m0 FROM r ORDER BY m0 LIMIT 1 OFFSET 1)
