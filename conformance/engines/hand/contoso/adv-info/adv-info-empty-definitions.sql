-- Definitions the model may set, counted from the model (COUNTROWS of none is BLANK): detail rows,
-- format string definitions, alternate of, data coverage, group by columns, related column details.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
col AS (SELECT value AS c FROM tbl, json_each(t, '$.columns')),
msr AS (SELECT value AS x FROM tbl, json_each(t, '$.measures')),
part AS (SELECT value AS p FROM tbl, json_each(t, '$.partitions'))
SELECT nullif((SELECT count(*) FROM msr WHERE (x->'detailRowsDefinition') IS NOT NULL) + (SELECT count(*) FROM tbl WHERE (t->'defaultDetailRowsDefinition') IS NOT NULL), 0),
       nullif((SELECT count(*) FROM msr WHERE (x->'formatStringDefinition') IS NOT NULL), 0),
       nullif((SELECT count(*) FROM col WHERE (c->'alternateOf') IS NOT NULL), 0),
       nullif((SELECT count(*) FROM part WHERE (p->'dataCoverageDefinition') IS NOT NULL), 0),
       nullif((SELECT count(*) FROM col, json_each(c, '$.relatedColumnDetails.groupByColumns')), 0),
       nullif((SELECT count(*) FROM col WHERE (c->'relatedColumnDetails') IS NOT NULL), 0)
