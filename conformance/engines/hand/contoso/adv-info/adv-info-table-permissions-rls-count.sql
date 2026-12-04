-- INFO.TABLEPERMISSIONS: all, and those with a row filter.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
role AS (SELECT value AS r FROM j, json_each(m, '$.model.roles')),
tp AS (SELECT value->>'filterExpression' AS fx FROM role, json_each(r, '$.tablePermissions'))
SELECT nullif(count(*), 0), nullif(count(*) FILTER (WHERE fx IS NOT NULL AND fx <> ''), 0) FROM tp
