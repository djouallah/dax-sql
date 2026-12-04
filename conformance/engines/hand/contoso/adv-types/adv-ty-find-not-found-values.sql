-- FIND / SEARCH: position of the text from the start, else the not-found value (a blank stays blank)
WITH c(i, f, t, st, nf, ci) AS (VALUES
  (1, 'z', 'abc', 1, NULL, false), (2, 'z', 'abc', 1, 0, true), (3, 'c', 'abc', 4, -1, false),
  (4, 'a', 'abc', 10, -1, true), (5, 'a', '', 1, -2, false)),
r AS (SELECT i, CASE WHEN st <= length(t) AND instr(CASE WHEN ci THEN lower(substr(t, st)) ELSE substr(t, st) END, CASE WHEN ci THEN lower(f) ELSE f END) > 0
        THEN instr(CASE WHEN ci THEN lower(substr(t, st)) ELSE substr(t, st) END, CASE WHEN ci THEN lower(f) ELSE f END) + st - 1 ELSE nf END AS p FROM c),
l AS (SELECT list(p ORDER BY i) AS l FROM r)
SELECT l[1], l[2], l[3], l[4], l[5], l[1] IS NULL FROM l
