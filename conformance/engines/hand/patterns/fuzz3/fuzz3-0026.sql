-- DISTINCTCOUNT is no measure: the calculation items leave it alone, each item counts the months.
WITH ti(item) AS (VALUES ('Current'), ('PY'), ('YoY'), ('YoY %'), ('YTD'), ('MAT'))
SELECT item, (SELECT count(DISTINCT Month) FROM "Date") FROM ti
