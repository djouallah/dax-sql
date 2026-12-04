-- The years whose returns exceed 1000 filter the largest return: none, so blank and no row.
WITH y AS (SELECT d."Year" FROM Returns x JOIN "Date" d ON d."Date" = x."Date" GROUP BY d."Year" HAVING abs(sum(x.ReturnQty)) > 1000),
r AS (SELECT max(x.ReturnQty) AS m0 FROM Returns x JOIN "Date" d ON d."Date" = x."Date" JOIN Product p ON p.ProductKey = x.ProductKey
      WHERE d."Year" IN (SELECT "Year" FROM y) AND p.Name IN ('Cap'))
SELECT m0 FROM r WHERE m0 IS NOT NULL
