SELECT * FROM (VALUES
  ('Sales Only', 'column', 'Amount'), ('Sales Only', 'column', 'Quantity'),
  ('Sales Only', 'column', 'Category'), ('Sales Only', 'column', 'Subcategory'), ('Sales Only', 'column', 'Product'),
  ('Sales Only', 'column', 'Date'), ('Sales Only', 'column', 'Year'),
  ('Sales Only', 'measure', 'Sales Amount'), ('Sales Only', 'measure', 'Total Quantity'),
  ('Stores', 'column', 'Store'), ('Stores', 'column', 'City'), ('Stores', 'column', 'Country'),
  ('Stores', 'measure', 'Sales Amount'), ('Stores', 'measure', 'Sales Local')
) t(p, k, o) ORDER BY lower(p), lower(k), lower(o)
