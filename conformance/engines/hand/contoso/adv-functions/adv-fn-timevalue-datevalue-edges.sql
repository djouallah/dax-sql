SELECT NULL::TIMESTAMP,
  TIMESTAMP '1899-12-30' + (strptime('1:30 PM', '%I:%M %p') - TIMESTAMP '1900-01-01'),
  TIMESTAMP '1899-12-30' + (strptime('12:15 AM', '%I:%M %p') - TIMESTAMP '1900-01-01'),
  strptime('29 Feb 2024', '%d %b %Y'),
  strptime('2024-02-29', '%Y-%m-%d'),
  try_strptime('2023-02-29', '%Y-%m-%d'),
  date_trunc('day', strptime('2024-02-29 13:45', '%Y-%m-%d %H:%M'))
