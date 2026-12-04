-- the Axis field parameter, its rows as the model's calculated table defines them
SELECT * FROM (VALUES
  ('Category', '''Product''[Category]', 0, 'Product'),
  ('Subcategory', '''Product''[Subcategory]', 1, 'Product'),
  ('Country', '''Store''[Country]', 2, 'Store'),
  ('City', '''Store''[City]', 3, 'Store'),
  ('Month', '''Date''[Month Name]', 4, 'Date')
) AS a(axis, fields, ord, grp)
ORDER BY ord
