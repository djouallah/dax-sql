-- b0/rev: US 30/360; b1: actual/actual; b2: actual/360; b3: actual/365; b4: European 30/360.
WITH p(a, b) AS (VALUES (DATE '2024-01-31', DATE '2024-03-31'))
SELECT
  ((year(b) - year(a)) * 360 + (month(b) - month(a)) * 30
    + (CASE WHEN day(b) = 31 AND least(day(a), 30) >= 30 THEN 30 ELSE day(b) END) - least(day(a), 30)) / 360.0,
  date_diff('day', DATE '2023-12-15', DATE '2024-03-01') / 366.0,
  date_diff('day', DATE '2024-01-01', DATE '2024-12-31') / 360.0,
  date_diff('day', DATE '2024-01-01', DATE '2024-12-31') / 365.0,
  ((year(DATE '2024-08-31') - year(DATE '2024-02-29')) * 360 + (month(DATE '2024-08-31') - month(DATE '2024-02-29')) * 30
    + least(day(DATE '2024-08-31'), 30) - least(day(DATE '2024-02-29'), 30)) / 360.0,
  ((year(b) - year(a)) * 360 + (month(b) - month(a)) * 30
    + (CASE WHEN day(b) = 31 AND least(day(a), 30) >= 30 THEN 30 ELSE day(b) END) - least(day(a), 30)) / 360.0,
  date_diff('day', DATE '2023-06-01', DATE '2025-06-01')
    / (date_diff('day', DATE '2023-01-01', DATE '2026-01-01') / 3.0)
FROM p
