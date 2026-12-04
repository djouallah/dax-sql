-- INFO.CALCDEPENDENCY of the query EVALUATE { [Margin %] }: the measure it names, and the columns and
-- tables reached through the measures beneath it (Table[Column] references, tables iterated by an X
-- function), with each iterated table's RowNumber column.
WITH RECURSIVE j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname, value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
-- the measures reached from [Margin %]
reach AS (
  SELECT mname, expr FROM msr WHERE mname = 'Margin %'
  UNION
  SELECT m2.mname, m2.expr
  FROM reach, LATERAL unnest(regexp_extract_all(reach.expr, '(^|[^A-Za-z0-9_''\]])\[([^\]]+)\]', 2)) AS u(ref)
  JOIN msr m2 ON lower(m2.mname) = lower(u.ref)),
cols AS (SELECT DISTINCT unnest(regexp_extract_all(expr, '([A-Za-z0-9_]+|''[^'']+'')\[([^\]]+)\]', 1)) AS tb,
                         unnest(regexp_extract_all(expr, '([A-Za-z0-9_]+|''[^'']+'')\[([^\]]+)\]', 2)) AS cl FROM reach),
tabs AS (SELECT DISTINCT unnest(regexp_extract_all(expr, '[A-Z]+X\(\s*([A-Za-z0-9_]+)\s*,', 1)) AS tb FROM reach),
dep AS (
  SELECT 'COLUMN' AS kind, trim(tb, '''') AS rt, cl AS ro FROM cols
  UNION SELECT 'COLUMN', tb, 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61' FROM tabs
  UNION SELECT 'TABLE', tb, tb FROM tabs
  UNION SELECT 'MEASURE', tname, mname FROM msr WHERE mname = 'Margin %')
SELECT 'QUERY', NULL, NULL, kind, rt, ro FROM dep
ORDER BY kind, lower(rt), lower(ro)
