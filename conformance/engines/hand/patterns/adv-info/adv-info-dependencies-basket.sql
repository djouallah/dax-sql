-- INFO.DEPENDENCIES of the measure Basket Bike Attach %: the measures its formula names.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT tname, value->>'name' AS mname, value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
-- each measure's references to measures ([Name] not after a table name), one row per pair
dep AS (SELECT DISTINCT a.tname, a.mname, r.tname AS rtname, r.mname AS rmname
        FROM (SELECT tname, mname, unnest(regexp_extract_all(expr, '(^|[^A-Za-z0-9_''\]])\[([^\]]+)\]', 2)) AS ref FROM msr) a
        JOIN msr r ON lower(r.mname) = lower(a.ref))
SELECT 'MEASURE', tname, mname, 'MEASURE', rtname, rmname FROM dep WHERE mname = 'Basket Bike Attach %'
ORDER BY lower(tname), lower(mname), lower(rtname), lower(rmname)
