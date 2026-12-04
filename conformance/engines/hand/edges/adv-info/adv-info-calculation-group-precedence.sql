-- INFO.CALCULATIONGROUPS read from the model: each calculation group's table and precedence.
SELECT t.name, t.calculationGroup.precedence
FROM (SELECT unnest(model.tables) AS t FROM read_json('conformance/models/edges/model.bim', maximum_object_size = 100000000))
WHERE t.calculationGroup IS NOT NULL
