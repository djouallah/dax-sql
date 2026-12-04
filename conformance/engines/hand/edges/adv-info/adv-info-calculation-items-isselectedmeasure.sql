-- INFO.CALCULATIONITEMS whose expression contains ISSELECTEDMEASURE (CONTAINSSTRING: case-insensitive).
SELECT i.name
FROM (SELECT unnest(t.calculationGroup.calculationItems) AS i
      FROM (SELECT unnest(model.tables) AS t FROM read_json('conformance/models/edges/model.bim', maximum_object_size = 100000000)) WHERE t.calculationGroup IS NOT NULL)
WHERE i.expression ILIKE '%ISSELECTEDMEASURE%'
