-- PERCENTILE.EXC / PERCENTILEX.EXC: rank r = k(n + 1) in the sorted values, interpolated between
-- the values at floor(r) and floor(r) + 1; a rank outside 1..n is blank.
WITH v AS (SELECT list(Price::DOUBLE ORDER BY Price) FILTER (WHERE Price IS NOT NULL) AS l,
                  list(Price::DOUBLE * 2 ORDER BY Price) FILTER (WHERE Price IS NOT NULL) AS x
           FROM Product),
a AS (SELECT t.id, CASE WHEN t.ex THEN v.x ELSE v.l END AS s, t.k
      FROM v, (VALUES (1, false, 0.5), (2, false, 0.25), (3, false, 0.75), (4, true, 0.25)) t(id, ex, k)),
r AS (SELECT id, s, k * (len(s) + 1) AS r, floor(k * (len(s) + 1))::INT AS i FROM a),
p AS (SELECT id, CASE WHEN r < 1 OR r > len(s) THEN NULL
                      WHEN i = r THEN s[i]
                      ELSE s[i] + (r - i) * (s[i + 1] - s[i]) END AS v FROM r)
SELECT max(v) FILTER (WHERE id = 1), max(v) FILTER (WHERE id = 2), max(v) FILTER (WHERE id = 3),
       max(v) FILTER (WHERE id = 4) FROM p
