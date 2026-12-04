WITH a AS (SELECT * FROM (VALUES
  ('Category', '''Product''[Category]', 0, 'Product'),
  ('Subcategory', '''Product''[Subcategory]', 1, 'Product'),
  ('Country', '''Store''[Country]', 2, 'Store'),
  ('City', '''Store''[City]', 3, 'Store'),
  ('Month', '''Date''[Month Name]', 4, 'Date')
) AS a(axis, fields, ord, grp))
SELECT
  (SELECT max(axis) FROM a WHERE fields = '''Store''[City]') AS city,
  (SELECT max(ord) FROM a WHERE fields = '''Date''[Month Name]') AS month,
  (SELECT max(fields) FROM a WHERE axis = 'Month') AS text
