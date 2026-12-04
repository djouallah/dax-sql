-- FORMAT: a blank is empty text, halves away from zero, sections positive;negative;zero
SELECT
  '',
  format('{:.2f}', round(-0.004::DECIMAL(18,3), 2) + 0),
  format('{:.0f}', round(2.5::DECIMAL(18,3), 0)),
  format('{:.0f}', round(3.5::DECIMAL(18,3), 0)),
  format('{:.0f}%', round(0.125::DECIMAL(18,3) * 100, 0)),
  '1E+15',
  CASE WHEN true THEN 'True' ELSE 'False' END,
  strftime(DATE '2024-02-29', '%A %b ') || day(DATE '2024-02-29') || strftime(DATE '2024-02-29', ' %Y'),
  CASE WHEN -5 > 0 THEN CAST(5 AS VARCHAR) WHEN -5 < 0 THEN '(' || CAST(abs(-5) AS VARCHAR) || ')' ELSE 'zero' END,
  CASE WHEN 0 > 0 THEN CAST(0 AS VARCHAR) WHEN 0 < 0 THEN '(0)' ELSE 'zero' END
