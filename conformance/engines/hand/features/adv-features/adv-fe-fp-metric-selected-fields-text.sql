WITH axis AS (SELECT * FROM (VALUES ('Category', '''Product''[Category]', 0, 'Product'), ('Subcategory', '''Product''[Subcategory]', 1, 'Product'), ('Country', '''Store''[Country]', 2, 'Store'), ('City', '''Store''[City]', 3, 'Store'), ('Month', '''Date''[Month Name]', 4, 'Date')) AS t(axis, fields, ord, grp)), metric AS (SELECT * FROM (VALUES ('Amount', '''Sales''[Sales Amount]', 0), ('Quantity', '''Sales''[Total Quantity]', 1), ('Margin', '''Sales''[Margin]', 2)) AS t(metric, fields, ord))
SELECT (SELECT fields FROM metric WHERE metric = 'Margin') AS field,
  (SELECT fields FROM axis WHERE ord = 4) AS axis_field,
  -- no single Metric picked: the Metric measure's SWITCH has no branch
  CAST(NULL AS DOUBLE) AS metric_under_axis,
  (SELECT count(*) FROM metric) AS metric_count
