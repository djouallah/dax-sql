-- INFO.CALCDEPENDENCY of the query EVALUATE { [Return Rate] }: the measure it names, and the columns and
-- tables reached through the measures beneath it, read from the model.
WITH RECURSIVE j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname, value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
reach AS (
  SELECT mname, expr FROM msr WHERE mname = 'Return Rate'
  UNION
  SELECT m2.mname, m2.expr
  FROM reach, LATERAL unnest(regexp_extract_all(reach.expr, '(^|[^A-Za-z0-9_''\]])\[([^\]]+)\]', 2)) AS u(ref)
  JOIN msr m2 ON lower(m2.mname) = lower(u.ref)),
cols AS (SELECT DISTINCT unnest(regexp_extract_all(expr, '([A-Za-z0-9_]+|''[^'']+'')\[([^\]]+)\]', 1)) AS tb,
                         unnest(regexp_extract_all(expr, '([A-Za-z0-9_]+|''[^'']+'')\[([^\]]+)\]', 2)) AS cl FROM reach),
-- each table whose column is read: the table and its RowNumber column too
dep AS (
  SELECT 'COLUMN' AS kind, trim(tb, '''') AS rt, cl AS ro FROM cols
  UNION SELECT 'COLUMN', trim(tb, ''''), 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61' FROM cols
  UNION SELECT 'TABLE', trim(tb, ''''), trim(tb, '''') FROM cols
  UNION SELECT 'MEASURE', tname, mname FROM msr WHERE mname = 'Return Rate')
SELECT 'QUERY', NULL, NULL, kind, rt, ro FROM dep
ORDER BY kind, lower(rt), lower(ro)
