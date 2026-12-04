-- VALUE: spaces, thousands separators and a currency symbol are allowed around the number.
WITH t(k, s) AS (VALUES ('a', ' 12 '), ('b', '1e3'), ('c', '1,234.5'), ('d', '$1,000'), ('e', '-0'), ('f', '.5'), ('g', CAST(12 AS VARCHAR))),
r AS (SELECT k, CAST(replace(replace(trim(s), ',', ''), '$', '') AS DOUBLE) + 0.0 AS v FROM t)
SELECT (SELECT v FROM r WHERE k = 'a'), (SELECT v FROM r WHERE k = 'b'), (SELECT v FROM r WHERE k = 'c'), (SELECT v FROM r WHERE k = 'd'),
       (SELECT v FROM r WHERE k = 'e'), (SELECT v FROM r WHERE k = 'f'), (SELECT v FROM r WHERE k = 'g')
