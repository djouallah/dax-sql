-- DATE(y, m, d) with y from 0 to 99 is 1900 + y, constant or read from the model; 100 and up as given.
WITH y AS (SELECT 99 AS lit, min(ProductKey) + 98 AS d1, min(ProductKey) + 99 AS d2 FROM Product)
SELECT CASE WHEN lit < 100 THEN lit + 1900 ELSE lit END,
       CASE WHEN d1 < 100 THEN d1 + 1900 ELSE d1 END,
       CASE WHEN d2 < 100 THEN d2 + 1900 ELSE d2 END
FROM y
