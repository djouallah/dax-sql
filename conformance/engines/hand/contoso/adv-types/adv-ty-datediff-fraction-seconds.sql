-- DATEDIFF counts the boundaries crossed: whole seconds (minutes) of each end since midnight.
WITH t(s1, e1, s2, e2, s3, e3) AS (SELECT 0.0, 1.5, 0.4, 1.4, 59.6, 60.0)
SELECT CAST(floor(e1) - floor(s1) AS BIGINT), CAST(floor(e2) - floor(s2) AS BIGINT), CAST(floor(e3 / 60) - floor(s3 / 60) AS BIGINT) FROM t
