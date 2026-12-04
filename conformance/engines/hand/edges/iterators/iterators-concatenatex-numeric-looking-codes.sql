-- Product codes compared as text under the model's collation, which ignores hyphens (a word sort:
-- "-7" sorts as "7", just after it; "1e-6" as "1e6"): joined ascending and descending, the least
-- and greatest code, and the total of their lengths.
WITH c AS (SELECT Code, replace(Code, '-', '') AS k, Code LIKE '%-%' AS h FROM Product)
SELECT
  string_agg(Code, ',' ORDER BY k COLLATE en_us ASC, h ASC),
  string_agg(Code, ',' ORDER BY k COLLATE en_us DESC, h DESC),
  (list(Code ORDER BY k COLLATE en_us ASC, h ASC))[1],
  (list(Code ORDER BY k COLLATE en_us DESC, h DESC))[1],
  SUM(length(Code))
FROM c
