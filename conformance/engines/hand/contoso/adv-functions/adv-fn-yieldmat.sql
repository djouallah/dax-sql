-- YIELDMAT, basis 0 (US 30/360): A = issue..settlement, DSM = settlement..maturity, DIM = issue..maturity.
WITH p AS (SELECT DATE '2008-03-15' AS s, DATE '2008-11-03' AS m, DATE '2007-11-08' AS i, 0.0625 AS rate, 100.0123 AS pr),
d AS (SELECT rate, pr,
  (year(s) - year(i)) * 360 + (month(s) - month(i)) * 30 + least(day(s), 30) - least(day(i), 30) AS a,
  (year(m) - year(s)) * 360 + (month(m) - month(s)) * 30 + least(day(m), 30) - least(day(s), 30) AS dsm,
  (year(m) - year(i)) * 360 + (month(m) - month(i)) * 30 + least(day(m), 30) - least(day(i), 30) AS dim
  FROM p)
SELECT ((1 + dim / 360.0 * rate) - (pr / 100 + a / 360.0 * rate)) / (pr / 100 + a / 360.0 * rate) * 360.0 / dsm FROM d
