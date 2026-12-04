-- PERCENTILEX.EXC / .INC over IF(Price >= 100, Price): every row's value counts, blanks sort first;
-- an interpolation between two blanks is blank, a blank next to a value counts as 0. EXC ranks at
-- k(n + 1), INC at k(n - 1) + 1; a rank outside 1..n is blank. An empty table gives blank.
WITH v AS (SELECT list(CASE WHEN Price >= 100 THEN Price::DOUBLE END
                       ORDER BY CASE WHEN Price >= 100 THEN Price::DOUBLE END NULLS FIRST) AS l FROM Product),
e AS (SELECT coalesce((SELECT list(Price::DOUBLE ORDER BY Price) FROM Product WHERE false), []::DOUBLE[]) AS l),
a AS (SELECT t.id, CASE WHEN t.id = 6 THEN e.l ELSE v.l END AS s,
             CASE WHEN t.ex THEN t.k * (len(CASE WHEN t.id = 6 THEN e.l ELSE v.l END) + 1)
                  ELSE t.k * (len(v.l) - 1) + 1 END AS r
      FROM v, e, (VALUES (1, true, 0.5), (2, true, 0.75), (3, true, 0.8), (4, false, 0.5),
                         (5, false, 0.875), (6, true, 0.5)) t(id, ex, k)),
r AS (SELECT id, s, r, floor(r)::INT AS i FROM a),
p AS (SELECT id, CASE WHEN len(s) = 0 OR r < 1 OR r > len(s) THEN NULL
                      WHEN i = r THEN s[i]
                      WHEN s[i] IS NULL AND s[i + 1] IS NULL THEN NULL
                      ELSE coalesce(s[i], 0) + (r - i) * (coalesce(s[i + 1], 0) - coalesce(s[i], 0)) END AS v
      FROM r)
SELECT max(v) FILTER (WHERE id = 1), max(v) FILTER (WHERE id = 2), max(v) FILTER (WHERE id = 3),
       max(v) FILTER (WHERE id = 4), max(v) FILTER (WHERE id = 5), max(v) FILTER (WHERE id = 6) FROM p
