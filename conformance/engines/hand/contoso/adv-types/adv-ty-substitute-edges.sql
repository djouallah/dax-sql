-- SUBSTITUTE: all non-overlapping matches, case-sensitive; an empty old text changes nothing; a blank new text deletes;
-- an instance (rounded) counts matches at every position, overlapping ones too
WITH a AS (
  SELECT
    replace('aaa', 'aa', 'b') AS a,
    CASE WHEN '' = '' THEN 'abc' ELSE replace('abc', '', 'x') END AS b,
    replace('Abc', 'a', 'x') AS c,
    replace('a.b.c', '.', '') AS e,
    replace(1231::VARCHAR, 1::VARCHAR, 9::VARCHAR) AS f,
    replace('abc', 'b', coalesce(NULL, '')) AS g
),
inst AS (  -- the n-th match, counting from every position
  SELECT k, t, o, x, (list_filter(range(1, length(t) + 1), lambda p: substr(t, p, length(o)) = o))[CAST(round(n) AS INTEGER)] AS p
  FROM (VALUES ('d', 'aaaa', 'aa', 'b', 2), ('h', 'aaa', 'a', 'b', 1.5)) v(k, t, o, x, n)
),
s AS (SELECT k, CASE WHEN p IS NULL THEN t ELSE left(t, p - 1) || x || substr(t, p + length(o)) END AS v FROM inst)
SELECT a, b, c, (SELECT v FROM s WHERE k = 'd'), e, f, g, (SELECT v FROM s WHERE k = 'h') FROM a
