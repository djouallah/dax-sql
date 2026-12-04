-- CONVERT of a text: spaces trimmed, an exponent and a thousands separator read, a date read as its
-- serial; an INTEGER rounded half to even; an empty text is an error (IFERROR's -1).
WITH t(k, s, isint) AS (VALUES ('a', '12.5', true), ('b', ' 12 ', true), ('c', '1e3', true), ('d', '1,234', false),
                               ('e', '2024-01-01', false), ('f', '', true)),
n AS (SELECT k, isint, coalesce(TRY_CAST(replace(trim(s), ',', '') AS DOUBLE),
                                datediff('day', DATE '1899-12-30', TRY_CAST(trim(s) AS DATE))::DOUBLE) AS x FROM t),
r AS (SELECT k, coalesce(CASE WHEN isint THEN round_even(x, 0) ELSE x END, -1) AS v FROM n)
SELECT (SELECT v FROM r WHERE k = 'a'), (SELECT v FROM r WHERE k = 'b'), (SELECT v FROM r WHERE k = 'c'),
       (SELECT v FROM r WHERE k = 'd'), (SELECT v FROM r WHERE k = 'e'), (SELECT v FROM r WHERE k = 'f')
