WITH a AS (SELECT * FROM (VALUES
  ('Category', '''Product''[Category]', 0, 'Product'),
  ('Subcategory', '''Product''[Subcategory]', 1, 'Product'),
  ('Country', '''Store''[Country]', 2, 'Store'),
  ('City', '''Store''[City]', 3, 'Store'),
  ('Month', '''Date''[Month Name]', 4, 'Date')
) AS a(axis, fields, ord, grp))
SELECT
  (SELECT string_agg(axis, ',' ORDER BY lower(axis)) FROM a) AS by_value,
  (SELECT string_agg(axis, ',' ORDER BY ord) FROM a) AS by_order,
  (SELECT string_agg(axis, ',' ORDER BY lower(axis)) FROM (SELECT axis FROM a ORDER BY lower(axis) LIMIT 2)) AS top2
