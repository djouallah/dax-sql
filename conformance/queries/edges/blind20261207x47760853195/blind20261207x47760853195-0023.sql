-- note: a random report query (conformance/tools/fuzz-sql.mjs edges 100 516212961 blind20261207x47760853195, number 23)
-- roles: Europe
SELECT AGG("Total Cost") AS m1
FROM model
WHERE StoreProfile.Manager IN ('Hélène Lefèvre', 'Anouk de Vries') AND Region.Region NOT IN ('Antarctica')
