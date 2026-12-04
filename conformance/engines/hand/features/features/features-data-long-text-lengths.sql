-- the stored text is at most 32 764 characters (longer values are cut there)
WITH e AS (SELECT "Id", left("Long Text", 32764) AS t FROM "Edge")
SELECT "Id", length(t) AS len, left(t, 5) AS "left", right(t, 10) AS "right" FROM e ORDER BY "Id"
