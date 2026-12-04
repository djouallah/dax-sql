-- UNICHAR of a fractional code: rounded half away from zero; a code below 1 or past U+10FFFF is an error.
WITH t(k, c) AS (VALUES ('a', 65.5), ('b', 66.5), ('c', 0.6), ('d', 1114112)),
r AS (SELECT k, CASE WHEN c >= 1 AND round(c) <= 1114111 THEN chr(round(c)::INTEGER) ELSE 'err' END AS v FROM t)
SELECT (SELECT v FROM r WHERE k = 'a'), (SELECT v FROM r WHERE k = 'b'), (SELECT v FROM r WHERE k = 'c'), (SELECT v FROM r WHERE k = 'd')
