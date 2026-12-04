-- DATEDIFF in hours, minutes, seconds, days: boundaries crossed, negative backwards; TIME values on 1899-12-30.
SELECT date_diff('hour', TIMESTAMP '2024-01-01 10:59:59', TIMESTAMP '2024-01-01 11:00:00'),
  date_diff('minute', TIMESTAMP '2024-01-01 10:59:59', TIMESTAMP '2024-01-01 11:00:00'),
  date_diff('second', TIMESTAMP '2024-01-01 10:59:59', TIMESTAMP '2024-01-01 11:00:00'),
  date_diff('second', TIMESTAMP '2024-01-01', TIMESTAMP '2025-01-01'),
  date_diff('day', TIMESTAMP '2024-01-01 23:00:00', TIMESTAMP '2024-01-02 01:00:00'),
  date_diff('hour', TIMESTAMP '2024-01-02 01:00:00', TIMESTAMP '2024-01-01 23:00:00'),
  date_diff('minute', TIMESTAMP '1899-12-30 10:00:00', TIMESTAMP '1899-12-30 09:30:00')
