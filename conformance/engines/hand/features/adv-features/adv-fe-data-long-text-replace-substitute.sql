-- SUBSTITUTE(..., 999): only the 999th "0" (none when there are fewer); REPLACE past the end appends
WITH e AS (SELECT "Id", left("Long Text", 32764) AS t FROM "Edge" WHERE length(left(coalesce("Long Text", ''), 32764)) >= 10)
SELECT "Id",
       right(regexp_replace(t, '^((?:[^0]*0){998}[^0]*)0', '\1#', 's'), 22) AS sub999,
       length(t) + 2 AS replace_end,
       left(substr(t, 4), 5) AS replace_head,
       (length(t) - length(replace(t, 'ghij', ''))) / 4 AS count_ghij
FROM e ORDER BY "Id"
