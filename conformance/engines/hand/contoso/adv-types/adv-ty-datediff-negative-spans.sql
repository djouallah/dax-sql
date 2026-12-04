-- DATEDIFF counts unit boundaries from start to end, negative when the end is before the start.
SELECT date_diff('month', DATE '2024-03-31', DATE '2024-01-31'), date_diff('year', DATE '2024-12-31', DATE '2025-01-01'),
  date_diff('quarter', DATE '2024-01-01', DATE '2023-12-31'), date_diff('month', DATE '2024-01-31', DATE '2024-02-01'),
  date_diff('year', DATE '2024-02-29', DATE '2025-02-28'), date_diff('year', DATE '2025-01-01', DATE '2024-12-31'),
  date_diff('quarter', DATE '2024-03-31', DATE '2024-04-01'), date_diff('day', DATE '2024-01-01', DATE '2024-01-01'),
  date_diff('day', DATE '2024-05-15', DATE '2023-01-20')
