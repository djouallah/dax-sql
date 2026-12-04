-- INFO.DEPENDENCIES of the measure Sales YoY %: the measures its formula names ([Name] not after a
-- table name), each with its home table.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/edges/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname, value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
refs AS (SELECT DISTINCT msr.tname, msr.mname, unnest(regexp_extract_all(expr, '(^|[^A-Za-z0-9_''\]])\[([^\]]+)\]', 2)) AS ref
         FROM msr WHERE mname = 'Sales YoY %')
SELECT 'MEASURE', refs.tname, refs.mname, 'MEASURE', r.tname, r.mname
FROM refs JOIN msr r ON lower(r.mname) = lower(refs.ref)
ORDER BY 1, lower(refs.tname), lower(refs.mname), 4, lower(r.tname), lower(r.mname)
