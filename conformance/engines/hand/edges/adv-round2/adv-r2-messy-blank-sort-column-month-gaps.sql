-- shipped amount by the ship date's month name (Date's blank row takes blank ship dates and those
-- past the Date table): the five largest, ties broken on the name
WITH m AS (
  SELECT d."Month Name" AS mn, SUM(x.Quantity * x."Unit Price") AS shipped
  FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Ship Date"
  GROUP BY ALL)
SELECT mn, shipped FROM m WHERE shipped IS NOT NULL
ORDER BY shipped DESC, mn COLLATE en_us NULLS FIRST
LIMIT 5
