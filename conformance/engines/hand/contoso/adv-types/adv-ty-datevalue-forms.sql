-- DATEVALUE of each text form, parsed by its pattern (en-US: month before day).
SELECT CAST(strptime('2024-02-29', '%Y-%m-%d') AS DATE), CAST(strptime('Feb 29, 2024', '%b %d, %Y') AS DATE),
  CAST(strptime('2/29/2024', '%m/%d/%Y') AS DATE), CAST(strptime('2024-03-05 13:45', '%Y-%m-%d %H:%M') AS DATE),
  CAST(strptime('March 2024', '%B %Y') AS DATE), CAST(strptime('29-Feb-2024', '%d-%b-%Y') AS DATE),
  CAST(strptime('2024/03/05', '%Y/%m/%d') AS DATE)
