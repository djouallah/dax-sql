-- BLANK under DAX operators: compares as 0 / '' under = <> < >, matches only BLANK under == and IN,
-- vanishes in + - with a value, stays BLANK in * / with a value, '' under &, FALSE as a condition.
WITH b AS (SELECT NULL::BIGINT AS v)
SELECT
  coalesce(v, 0) = 0, coalesce(v::VARCHAR, '') = '', coalesce(v, 0) = coalesce(v, 0),
  v IS NOT DISTINCT FROM 0, v IS NOT DISTINCT FROM v, coalesce(v, 0) <> 0,
  coalesce(v, 0) < 1, coalesce(v, 0) > -1,
  coalesce(v, 0) + 1, 1 - coalesce(v, 0), v + v,
  v * 2, v / 2,
  coalesce(v::VARCHAR, '') || 'x', NOT coalesce(v <> 0, false),
  v IS NOT DISTINCT FROM 0, v IS NOT DISTINCT FROM NULL,
  v % 3, CASE WHEN coalesce(v <> 0, false) THEN 'true' ELSE 'false' END
FROM b
