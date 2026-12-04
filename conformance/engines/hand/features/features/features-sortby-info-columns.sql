SELECT * FROM (VALUES
  ('Quarter Name', 'Quarter'), ('Month Name', 'Month Number'), ('Week Name', 'Week'), ('Day Name', 'Day of Week'),
  ('Color', 'Color Order'), ('Axis', 'Axis Order'), ('Metric', 'Metric Order'), ('Fmt', 'Ordinal')
) t(c, s) ORDER BY lower(c)
