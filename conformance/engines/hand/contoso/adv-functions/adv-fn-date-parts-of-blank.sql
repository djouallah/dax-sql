-- Date parts of a blank are blank.
WITH z(d) AS (SELECT CAST(NULL AS TIMESTAMP))
SELECT year(d), month(d), day(d), quarter(d), hour(d), dayofweek(d) + 1, weekofyear(d) FROM z
