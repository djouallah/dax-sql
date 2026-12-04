-- RATE: the r with pv * (1 + r)^n + pmt * (1 + r * type) * ((1 + r)^n - 1) / r + fv = 0, by Newton steps from the guess (0.1 by default)
WITH RECURSIVE c(id, n, pmt, pv, fv, typ, guess) AS (VALUES
  (1, 48, -200.0::DOUBLE, 8000.0::DOUBLE, 0.0::DOUBLE, 0, 0.1::DOUBLE),
  (2, 48, -200.0::DOUBLE, 8000.0::DOUBLE, 0.0::DOUBLE, 0, 0.5::DOUBLE),
  (3, 10, 0.0::DOUBLE, -1000.0::DOUBLE, 2000.0::DOUBLE, 0, 0.1::DOUBLE),
  (4, 12, -100.0::DOUBLE, 1100.0::DOUBLE, 0.0::DOUBLE, 1, 0.1::DOUBLE)),
it(id, step, r) AS (
  SELECT id, 0, guess FROM c
  UNION ALL
  SELECT it.id, step + 1, r - ff[1] / ((ff[2] - ff[1]) / 1e-9)
  FROM it JOIN c USING (id),
  LATERAL (SELECT list_transform([r, r + 1e-9], lambda t: pv * pow(1 + t, n) + pmt * (1 + t * typ) * (pow(1 + t, n) - 1) / t + fv) AS ff)
  WHERE step < 100)
SELECT (SELECT r FROM it WHERE id = 1 AND step = 100), (SELECT r FROM it WHERE id = 2 AND step = 100),
  (SELECT r FROM it WHERE id = 3 AND step = 100), (SELECT r FROM it WHERE id = 4 AND step = 100)
