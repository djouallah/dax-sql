-- Loan functions from the annuity equation pv * (1 + r) ^ n + pmt * (1 + r * type) * ((1 + r) ^ n - 1) / r + fv = 0:
-- PMT solves it for pmt, PV for pv, FV for fv, NPER for n, RATE for r (Newton's method from 0.1).
-- IPMT of period per is the balance after per - 1 payments (FV of per - 1 periods) times r; PPMT
-- is PMT less IPMT; CUMIPMT and CUMPRINC sum IPMT and PPMT over periods start..end.
-- ISPMT = pv * r * (per / nper - 1); EFFECT = (1 + i / k) ^ k - 1; NOMINAL = k * ((1 + e) ^ (1 / k) - 1);
-- RRI = (fv / pv) ^ (1 / n) - 1; PDURATION = (ln fv - ln pv) / ln(1 + r).
WITH RECURSIVE
pmt AS (SELECT 0.08::DOUBLE / 12 AS r, 10 AS n, 10000::DOUBLE AS pv),
ip AS (SELECT 0.1::DOUBLE / 12 AS r, 1 AS per, 36 AS n, 8000::DOUBLE AS pv),
pp AS (SELECT 0.1::DOUBLE / 12 AS r, 1 AS per, 24 AS n, 2000::DOUBLE AS pv),
-- the payment and the interest of a period, type 0
ipv AS (SELECT r, per, pv, -(pv * pow(1 + r, n)) * r / (pow(1 + r, n) - 1) AS pay FROM ip),
ppv AS (SELECT r, per, pv, -(pv * pow(1 + r, n)) * r / (pow(1 + r, n) - 1) AS pay FROM pp),
rate(i, r) AS (
  SELECT 0, 0.1::DOUBLE
  UNION ALL
  SELECT i + 1, r - (8000 * pow(1 + r, 48) + (-200) * (pow(1 + r, 48) - 1) / r)
                  / (8000 * 48 * pow(1 + r, 47) + (-200) * (48 * pow(1 + r, 47) * r - (pow(1 + r, 48) - 1)) / (r * r))
  FROM rate WHERE i < 100),
cum AS (SELECT 0.09::DOUBLE / 12 AS r, 360 AS n, 125000::DOUBLE AS pv),
cumper AS (SELECT r, pv, per, -(pv * pow(1 + r, n)) * r / (pow(1 + r, n) - 1) AS pay FROM cum, range(13, 25) t(per)),
cumv AS (SELECT r, pv, per, pay,
                -(pv * pow(1 + r, per - 1) + pay * (pow(1 + r, per - 1) - 1) / r) * r AS interest FROM cumper)
SELECT
  (SELECT -(pv * pow(1 + r, n)) * r / (pow(1 + r, n) - 1) FROM pmt),
  (SELECT -(pv * pow(1 + r, per - 1) + pay * (pow(1 + r, per - 1) - 1) / r) * r FROM ipv),
  (SELECT pay - (-(pv * pow(1 + r, per - 1) + pay * (pow(1 + r, per - 1) - 1) / r) * r) FROM ppv),
  (SELECT -(500 * (pow(1 + r, 240) - 1) / r) / pow(1 + r, 240) FROM (SELECT 0.08::DOUBLE / 12 AS r)),
  (SELECT -((-500) * pow(1 + r, 10) + (-200) * (1 + r) * (pow(1 + r, 10) - 1) / r) FROM (SELECT 0.06::DOUBLE / 12 AS r)),
  (SELECT ln(((-100) * (1 + r) - 10000 * r) / ((-100) * (1 + r) + (-1000) * r)) / ln(1 + r) FROM (SELECT 0.12::DOUBLE / 12 AS r)),
  (SELECT r FROM rate WHERE i = 100),
  (SELECT sum(interest) FROM cumv),
  (SELECT sum(pay - interest) FROM cumv),
  (SELECT 8000000 * r * (1::DOUBLE / 36 - 1) FROM (SELECT 0.1::DOUBLE / 12 AS r)),
  pow(1 + 0.0525::DOUBLE / 4, 4) - 1,
  4 * (pow(1 + 0.053543::DOUBLE, 1.0 / 4) - 1),
  pow(11000::DOUBLE / 10000, 1.0 / 96) - 1,
  (ln(2200::DOUBLE) - ln(2000::DOUBLE)) / ln(1 + 0.025::DOUBLE)
