-- The calculation group's items (model metadata); the expression has no measure reference, so the
-- items do not change it: DISTINCTCOUNT(Employee[Title]) * MIN(Budget[Budget]) (Customer does not
-- filter Budget).
WITH ti(name, ord) AS (
  VALUES ('Current', 0), ('PY', 1), ('YoY', 2), ('YoY %', 3), ('YTD', 4), ('MAT', 5)
)
SELECT name,
  (SELECT count(DISTINCT Title) FROM Employee) * (SELECT min(Budget) FROM Budget) AS m0
FROM ti
