-- the measures with a static format string or a dynamic one (formatStringDefinition)
SELECT * FROM (VALUES
  ('Margin', '#,##0.00', false),
  ('Margin %', NULL, true),
  ('Sales Amount', '#,##0.00', false),
  ('Sales Dollars', '$#,##0', false),
  ('Sales Local', NULL, true),
  ('Sales Short', NULL, true),
  ('Share of Parent', '0.00%', false),
  ('Total Quantity', '#,##0', false)
) AS t(m, fs, dyn)
ORDER BY lower(m)
