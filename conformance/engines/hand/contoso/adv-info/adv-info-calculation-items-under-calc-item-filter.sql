-- The items counted (a table: the YTD item does not touch it) and [Sales Amount] under YTD in 2022:
-- DATESYTD of the last 2022 date, the year's sales by order date.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/contoso/model.bim')),
tbl AS (SELECT value AS t, t->>'name' AS tname FROM j, json_each(m, '$.model.tables')),
item AS (SELECT tname, value->>'name' AS name, (value->>'ordinal')::BIGINT AS ordinal, value->>'expression' AS expr
         FROM tbl, json_each(t, '$.calculationGroup.calculationItems')),
s AS (SELECT sum(s.Amount) AS amt FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d.Year = 2022)
SELECT (SELECT count(*) FROM item), s.amt FROM s
