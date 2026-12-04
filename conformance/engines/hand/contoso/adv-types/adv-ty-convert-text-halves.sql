-- CONVERT of a text to INTEGER: the number it reads, rounded half to even.
WITH t(k, s) AS (VALUES ('a', '13.5'), ('b', '12.7'), ('c', '12.2'), ('d', '-12.5'), ('e', '0.5')),
r AS (SELECT k, coalesce(round_even(TRY_CAST(trim(s) AS DECIMAL(38, 10)), 0)::BIGINT, -1) AS v FROM t)
SELECT (SELECT v FROM r WHERE k = 'a'), (SELECT v FROM r WHERE k = 'b'), (SELECT v FROM r WHERE k = 'c'),
       (SELECT v FROM r WHERE k = 'd'), (SELECT v FROM r WHERE k = 'e')
