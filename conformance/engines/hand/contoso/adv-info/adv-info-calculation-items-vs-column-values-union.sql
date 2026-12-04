-- Item names against the values of both calculation group columns (the items, read from the
-- model): COUNTROWS of an empty EXCEPT is BLANK.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
item AS (SELECT tname, value->>'name' AS name, (value->>'ordinal')::BIGINT AS ordinal, value->>'expression' AS expr
         FROM tbl, json_each(t, '$.calculationGroup.calculationItems')),
vals AS (SELECT name FROM item)
SELECT nullif((SELECT count(*) FROM (SELECT name FROM item EXCEPT SELECT name FROM vals)), 0),
       nullif((SELECT count(*) FROM (SELECT name FROM vals EXCEPT SELECT name FROM item)), 0)
