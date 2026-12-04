-- the model's user hierarchies, none hidden, HideMembers Default (0)
SELECT * FROM (VALUES
  ('Date', 'Calendar Hierarchy', false, 0),
  ('Date', 'Week Hierarchy', false, 0),
  ('Product', 'Product Hierarchy', false, 0),
  ('Store', 'Geography', false, 0)
) AS t(tbl, h, hidden, hide)
ORDER BY tbl, h
