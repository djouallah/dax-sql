-- Settlement and maturity fall on coupon dates: Macaulay duration over whole periods, modified by 1 + yld/freq.
WITH p(name, f, n) AS (VALUES ('semi', 2, 16), ('annual', 1, 8)),
d AS (SELECT name, f, sum(t / f * (CASE WHEN t = n THEN 1 + 0.08 / f ELSE 0.08 / f END) / power(1 + 0.09 / f, t))
        / sum((CASE WHEN t = n THEN 1 + 0.08 / f ELSE 0.08 / f END) / power(1 + 0.09 / f, t)) dur
      FROM p, generate_series(1, n) g(t) GROUP BY name, f)
SELECT (SELECT dur / (1 + 0.09 / f) FROM d WHERE name = 'semi'), (SELECT dur / (1 + 0.09 / f) FROM d WHERE name = 'annual'), (SELECT dur FROM d WHERE name = 'semi')
