-- TimeUnit: TOM's TimeUnit enumeration (Unknown 0, Year 1, Quarter 4, Month 7, MonthOfYear 8, Week 11, WeekOfYear 12, Date 16, DayOfMonth 20, DayOfWeek 21)
SELECT * FROM (VALUES
  ('Gregorian Calendar', 1, 'Year', true),
  ('Gregorian Calendar', 4, 'Quarter', true),
  ('Gregorian Calendar', 4, 'Quarter Name', false),
  ('Gregorian Calendar', 7, 'Month', true),
  ('Gregorian Calendar', 8, 'Month Number', true),
  ('Gregorian Calendar', 8, 'Month Name', false),
  ('Gregorian Calendar', 20, 'Day of Month', true),
  ('Gregorian Calendar', 16, 'Date', true),
  ('ISO Week Calendar', 1, 'Week Year', true),
  ('ISO Week Calendar', 11, 'Week', true),
  ('ISO Week Calendar', 11, 'Week Name', false),
  ('ISO Week Calendar', 12, 'Week of Year', true),
  ('ISO Week Calendar', 21, 'Day of Week', true),
  ('ISO Week Calendar', 21, 'Day Name', false),
  ('ISO Week Calendar', 16, 'Date', true),
  ('ISO Week Calendar', 0, 'Working Day', false)
) t(cal, unit, col, prim)
ORDER BY cal, unit, prim DESC, col
