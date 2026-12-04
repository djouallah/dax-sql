SELECT * FROM (VALUES
  ('Calendar Hierarchy', 0, 'Year', 'Year'),
  ('Calendar Hierarchy', 1, 'Quarter', 'Quarter Name'),
  ('Calendar Hierarchy', 2, 'Month', 'Month Name'),
  ('Calendar Hierarchy', 3, 'Date', 'Date'),
  ('Week Hierarchy', 0, 'Week Year', 'Week Year'),
  ('Week Hierarchy', 1, 'Week', 'Week Name'),
  ('Week Hierarchy', 2, 'Day', 'Day Name'),
  ('Product Hierarchy', 0, 'Category', 'Category'),
  ('Product Hierarchy', 1, 'Subcategory', 'Subcategory'),
  ('Product Hierarchy', 2, 'Product', 'Product'),
  ('Geography', 0, 'Country', 'Country'),
  ('Geography', 1, 'City', 'City'),
  ('Geography', 2, 'Store', 'Store')
) AS t(h, ord, lvl, col)
ORDER BY lower(h), ord
