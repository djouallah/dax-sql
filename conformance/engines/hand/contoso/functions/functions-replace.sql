-- REPLACE(text, start, count, new): the text before start, new, then the text after start + count.
WITH a(i, t, st, n, nw) AS (VALUES (1, 'abcd', 1, 1, 'x'), (2, 'abcd', 2, 0, 'Z'), (3, 'abcd', 3, 5, ''), (4, 'abcd', 1, 3, 'xyz'), (5, 'abcd', 5, 1, 'q')),
r AS (SELECT i, left(t, st - 1) || nw || substr(t, st + n) AS v FROM a)
SELECT (SELECT v FROM r WHERE i = 1), (SELECT v FROM r WHERE i = 2), (SELECT v FROM r WHERE i = 3), (SELECT v FROM r WHERE i = 4), (SELECT v FROM r WHERE i = 5)
