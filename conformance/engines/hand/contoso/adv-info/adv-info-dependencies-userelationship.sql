-- INFO.DEPENDENCIES of Sales by Ship Date: the measures and columns it names.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname, value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
ctab AS (SELECT tname, value->'source'->>'expression' AS expr FROM tbl, json_each(t, '$.partitions') WHERE value->'source'->>'type' = 'calculated'),
item AS (SELECT tname, value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.calculationGroup.calculationItems')),
-- each measure's (and calculation item's) references to measures ([Name] not after a table name)
mref AS (SELECT DISTINCT kind, a.tname, a.mname, r.tname AS rtname, r.mname AS rmname
         FROM (SELECT 'MEASURE' AS kind, tname, mname, unnest(regexp_extract_all(expr, '(^|[^A-Za-z0-9_''\]])\[([^\]]+)\]', 2)) AS ref FROM msr
               UNION ALL
               SELECT 'CALC_TABLE', tname, tname, unnest(regexp_extract_all(expr, '\[([^\]]+)\]', 1)) FROM ctab
               UNION ALL
               SELECT 'CALCULATION_ITEM', tname, mname, unnest(regexp_extract_all(expr, '(^|[^A-Za-z0-9_''\]])\[([^\]]+)\]', 2)) FROM item) a
         JOIN msr r ON lower(r.mname) = lower(a.ref)),
-- each measure's tables: those of its columns, and those named bare (a table name not before '[')
tref AS (SELECT DISTINCT msr.tname, msr.mname, t2.tname AS rtname
         FROM msr JOIN tbl t2 ON regexp_matches(msr.expr, '(^|[^A-Za-z0-9_''])(' || t2.tname || '|''' || t2.tname || ''')\s*($|[^\[A-Za-z0-9_ ])')
                              OR regexp_matches(msr.expr, '(^|[^A-Za-z0-9_''])(' || t2.tname || '|''' || t2.tname || ''')\[')),
-- each measure's Table[Column] references
cref AS (SELECT DISTINCT tname, mname, trim(tb, '''') AS rtname, cl AS rcname
         FROM (SELECT tname, mname, unnest(regexp_extract_all(expr, '([A-Za-z0-9_]+|''[^'']+'')\[([^\]]+)\]', 1)) AS tb,
                      unnest(regexp_extract_all(expr, '([A-Za-z0-9_]+|''[^'']+'')\[([^\]]+)\]', 2)) AS cl FROM msr))
SELECT * FROM (
  SELECT 'MEASURE' AS k, tname, mname, 'MEASURE' AS rk, rtname, rmname FROM mref WHERE kind = 'MEASURE' AND mname = 'Sales by Ship Date'
  UNION SELECT 'MEASURE', tname, mname, 'TABLE', rtname, rtname FROM tref WHERE mname = 'Sales by Ship Date'
  UNION SELECT 'MEASURE', tname, mname, 'COLUMN', rtname, rcname FROM cref WHERE mname = 'Sales by Ship Date')
ORDER BY k, lower(tname), lower(mname), rk, lower(rtname), lower(rmname)
