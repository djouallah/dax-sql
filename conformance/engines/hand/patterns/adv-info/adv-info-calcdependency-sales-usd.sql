-- INFO.CALCDEPENDENCY of the query EVALUATE { [Sales USD] }: rows of object type QUERY (no table,
-- no object) for the measure the query names; the columns named (Table[Column]) by the measures
-- reached beneath it; the tables those measures use as tables (a bare table name: SUMMARIZE(Sales,
-- ..), COUNTROWS(ExchangeRate)) with each one's RowNumber column; a date table (dataCategory Time)
-- whose key column is reached, as a table (a filter on its key removes the table's filters); and
-- the active relationships between the tables reached.
WITH RECURSIVE j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname, value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
col AS (SELECT tname, value->>'name' AS cname, coalesce((value->>'isKey')::BOOLEAN, false) AS iskey FROM tbl, json_each(t, '$.columns')),
rel AS (SELECT value->>'name' AS rname, value->>'fromTable' AS ft, value->>'toTable' AS tt,
               coalesce((value->>'isActive')::BOOLEAN, true) AS active FROM j, json_each(m, '$.model.relationships')),
-- measures reached from the query's [Sales USD] ([Name] not after a table name)
reach(tname, mname, expr) AS (
  SELECT tname, mname, expr FROM msr WHERE mname = 'Sales USD'
  UNION
  SELECT r.tname, r.mname, r.expr
  FROM reach a, unnest(regexp_extract_all(a.expr, '(^|[^A-Za-z0-9_''\]])\[([^\]]+)\]', 2)) u(ref)
  JOIN msr r ON lower(r.mname) = lower(u.ref)),
-- columns named Table[Column] or 'Table'[Column]
cref AS (SELECT DISTINCT c.tname, c.cname, c.iskey
  FROM reach a, unnest(regexp_extract_all(a.expr, '(''[^'']+''|[A-Za-z_][A-Za-z0-9_]*)\[([^\]]+)\]', 0)) u(ref)
  JOIN col c ON lower(regexp_replace(u.ref, '^''?([^''\[]+)''?\[.*$', '\1')) = lower(c.tname)
            AND lower(regexp_extract(u.ref, '\[([^\]]+)\]$', 1)) = lower(c.cname)),
-- tables named bare: a table name right after '(' and before ',' or ')'
tref AS (SELECT DISTINCT t.tname
  FROM reach a, unnest(regexp_extract_all(a.expr, '\(\s*(''[^'']+''|[A-Za-z_][A-Za-z0-9_]*)\s*[,)]', 1)) u(ref)
  JOIN tbl t ON lower(trim(u.ref, '''')) = lower(t.tname)),
-- date tables whose key column is reached
dref AS (SELECT DISTINCT r.tname FROM cref r JOIN tbl t ON t.tname = r.tname WHERE r.iskey AND t.t->>'dataCategory' = 'Time'),
tabs AS (SELECT tname FROM cref UNION SELECT tname FROM tref),
dep AS (
  SELECT 'ACTIVE_RELATIONSHIP' AS rtype, ft AS rtable, rname AS robj FROM rel
   WHERE active AND ft IN (SELECT tname FROM tabs) AND tt IN (SELECT tname FROM tabs)
  UNION SELECT 'COLUMN', tname, cname FROM cref
  UNION SELECT 'COLUMN', tname, 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61' FROM tref
  UNION SELECT 'MEASURE', tname, mname FROM msr WHERE mname = 'Sales USD'
  UNION SELECT 'TABLE', tname, tname FROM (SELECT tname FROM tref UNION SELECT tname FROM dref))
SELECT 'QUERY', NULL, NULL, rtype, rtable, robj FROM dep
ORDER BY rtype, lower(rtable), lower(robj)
