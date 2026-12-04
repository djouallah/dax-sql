-- For each function named, the measures whose expression contains "<function>(" (case-insensitive, as CONTAINSSTRING).
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
msr AS (SELECT value->>'expression' AS expr FROM tbl, json_each(t, '$.measures')),
fn(f) AS (VALUES ('SAMEPERIODLASTYEAR'), ('DATEADD'), ('PARALLELPERIOD'), ('DATESYTD'), ('DATESINPERIOD'), ('TOTALMTD'), ('LASTNONBLANK'))
SELECT f, (SELECT nullif(count(*), 0) FROM msr WHERE contains(lower(expr), lower(f || '('))) FROM fn ORDER BY lower(f)
