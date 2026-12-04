-- LEFT / RIGHT: lengths rounded half away from zero, 1 by default, capped at the text; numbers and
-- dates as their text (dates M/d/yyyy, doubles 15 significant digits); an empty result is not blank
SELECT left('abc', 10), right('abc', 10), left('abc', 0), right('abc', 0), left('abc', 1), right(CAST(12345 AS VARCHAR), 2),
  left('abc', CAST(round(1.9::DECIMAL(38, 10), 0) AS INTEGER)), right('abc', CAST(round(2.5::DECIMAL(38, 10), 0) AS INTEGER)),
  left(strftime(DATE '2024-01-05', '%-m/%-d/%Y'), 4), right(printf('%.15G', 1::DOUBLE / 3), 3), left('abc', 0) IS NULL
