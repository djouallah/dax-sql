-- INFO.CALCULATIONITEMS whose expression filters the group's own column.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
tbl AS (SELECT value AS t FROM j, json_each(m, '$.model.tables')),
item AS (SELECT value AS i FROM tbl, json_each(t, '$.calculationGroup.calculationItems'))
SELECT i->>'name' FROM item
WHERE contains(lower(i->>'expression'), lower('''Time Intelligence''[Time Intelligence]'))
ORDER BY lower(i->>'name')
