SELECT * FROM (VALUES
  ('Sales Only', 'Sales', false), ('Sales Only', 'Product', false), ('Sales Only', 'Date', false),
  ('Stores', 'Store', false), ('Stores', 'Sales', false)
) t(p, tb, inc) ORDER BY lower(p), lower(tb)
