-- MID: start and length rounded half away from zero; past the end an empty text (not blank)
SELECT substr('abc', 5, 2), substr('abc', 2, 100), substr('abc', 3, 0), substr('abc', 1, CAST(round(1.9::DECIMAL(38, 10), 0) AS INTEGER)),
  substr('abc', CAST(round(1.9::DECIMAL(38, 10), 0) AS INTEGER), 1), substr('abc', 4, 1), length(substr('abc', 5, 2)), substr('abc', 5, 2) IS NULL,
  substr(CAST(12345 AS VARCHAR), 2, 3)
