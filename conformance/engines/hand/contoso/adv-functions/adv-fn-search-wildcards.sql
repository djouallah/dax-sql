WITH t(txt, pat, st) AS (VALUES
  ('abcd', 'b.d', 1), ('abcdef', 'c.*f', 1), ('a?b', '\?', 1), ('abc', 'b', 1), ('abab', 'a', 2), ('abc', 'x', 1), ('abc', 'x', 1), ('abc', '', 1))
SELECT
  max(p) FILTER (WHERE rn = 1), max(p) FILTER (WHERE rn = 2), max(p) FILTER (WHERE rn = 3), max(p) FILTER (WHERE rn = 4),
  max(p) FILTER (WHERE rn = 5), coalesce(max(p) FILTER (WHERE rn = 6), -1), max(p) FILTER (WHERE rn = 7), max(p) FILTER (WHERE rn = 8)
FROM (
  SELECT row_number() OVER () AS rn,
    CASE WHEN regexp_matches(lower(substr(txt, st)), lower(pat))
      THEN st + length(regexp_extract(lower(substr(txt, st)), '^(.*?)' || lower(pat), 1)) END AS p
  FROM t
)
