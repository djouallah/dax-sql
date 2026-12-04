-- EOMONTH: the last day of the month whole months (fraction rounded half away from zero) away.
SELECT last_day(DATE '2024-01-15' + INTERVAL (round(-1.5)::INT) MONTH), last_day(DATE '2024-02-10' + INTERVAL 12 MONTH),
  last_day(DATE '2023-02-10' + INTERVAL (round(1.9)::INT) MONTH), last_day(TIMESTAMP '2024-12-31 18:00:00'),
  last_day(DATE '2024-01-31' + INTERVAL (-13) MONTH), last_day(DATE '2024-03-15' + INTERVAL (round(-0.9)::INT) MONTH)
