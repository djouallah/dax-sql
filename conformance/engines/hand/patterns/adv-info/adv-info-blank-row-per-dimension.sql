-- On a Direct Lake model a table on the one side of a relationship has its blank row (VALUES counts it,
-- DISTINCT does not): 1 for each of the tables asked that is a relationship's one side, read from the model.
WITH j AS (SELECT content::JSON AS m FROM read_text('conformance/models/patterns/model.bim')),
rel AS (SELECT value->>'fromTable' AS ft, value->>'toTable' AS tt,
               coalesce(value->>'fromCardinality', 'many') AS fcard, coalesce(value->>'toCardinality', 'one') AS tcard
        FROM j, json_each(m, '$.model.relationships')),
one AS (SELECT tt AS t FROM rel WHERE tcard = 'one' UNION SELECT ft FROM rel WHERE fcard = 'one'),
f(t) AS (VALUES ('Product'), ('Subcategory'), ('Category'), ('Customer'), ('Date'), ('Employee'), ('Currency'), ('Account')),
flag AS (SELECT f.t, CASE WHEN f.t IN (SELECT t FROM one) THEN 1 ELSE 0 END AS b FROM f)
SELECT (SELECT b FROM flag WHERE t = 'Product'), (SELECT b FROM flag WHERE t = 'Subcategory'), (SELECT b FROM flag WHERE t = 'Category'),
       (SELECT b FROM flag WHERE t = 'Customer'), (SELECT b FROM flag WHERE t = 'Date'), (SELECT b FROM flag WHERE t = 'Employee'),
       (SELECT b FROM flag WHERE t = 'Currency'), (SELECT b FROM flag WHERE t = 'Account')
