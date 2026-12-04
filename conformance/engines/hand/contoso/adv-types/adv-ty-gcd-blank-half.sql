-- GCD / LCM: a blank is 0, arguments rounded half away from zero first
SELECT gcd(CAST(round(coalesce(NULL, 0)::DECIMAL(38, 10), 0) AS BIGINT), 6),
  lcm(CAST(round(coalesce(NULL, 0)::DECIMAL(38, 10), 0) AS BIGINT), 6),
  gcd(CAST(round(2.5::DECIMAL(38, 10), 0) AS BIGINT), 6),
  gcd(CAST(round(3.5::DECIMAL(38, 10), 0) AS BIGINT), 14),
  gcd(CAST(round(-0.4::DECIMAL(38, 10), 0) AS BIGINT), 6)
