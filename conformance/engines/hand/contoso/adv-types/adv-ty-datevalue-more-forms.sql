-- DATEVALUE of more text forms (en-US: month before day). Dots are not a date separator it reads and
-- a bare number is not a date text: errors, blank by IFERROR.
SELECT CAST(try_strptime('1 March 2024', '%d %B %Y') AS DATE), CAST(try_strptime('March 5 2024', '%B %d %Y') AS DATE),
  CAST(NULL AS DATE), CAST(try_strptime('3/5/24', '%m/%d/%y') AS DATE),
  CAST(try_strptime('1899-12-30 12:30', '%Y-%m-%d %H:%M') AS DATE), CAST(NULL AS DATE)
