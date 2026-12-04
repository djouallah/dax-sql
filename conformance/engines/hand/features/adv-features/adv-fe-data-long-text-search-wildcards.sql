-- SEARCH: case-insensitive, ? one character, * any; -1 when not found. CONTAINSSTRING: case-insensitive
WITH e AS (SELECT "Id", coalesce(left("Long Text", 32764), '') AS t FROM "Edge")
SELECT "Id",
       CASE WHEN regexp_matches(t, '8.ten', 'si') THEN length(regexp_extract(t, '^(.*?)8.ten', 1, 'si')) + 1 ELSE -1 END AS wild_q,
       CASE WHEN regexp_matches(t, 'str.*-ü', 'si') THEN length(regexp_extract(t, '^(.*?)str.*-ü', 1, 'si')) + 1 ELSE -1 END AS wild_star,
       contains(lower(t), lower('ÅNGSTRÖM')) AS contains_ci,
       contains(t, 'Ångström') AS contains_exact
FROM e ORDER BY "Id"
