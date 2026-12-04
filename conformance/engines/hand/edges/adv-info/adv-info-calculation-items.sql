-- INFO.CALCULATIONITEMS read from the model, in ordinal order.
SELECT i.ordinal, i.name, i.expression
FROM (SELECT unnest(t.calculationGroup.calculationItems) AS i
      FROM (SELECT unnest(model.tables) AS t FROM read_json('conformance/models/edges/model.bim', maximum_object_size = 100000000)) WHERE t.calculationGroup IS NOT NULL)
ORDER BY i.ordinal
