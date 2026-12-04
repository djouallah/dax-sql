-- FORMAT with custom number patterns, on the query's constants: decimal rounding half away from
-- zero; # drops a zero integer part and trailing zeros; 0 pads; , groups thousands (a trailing ,
-- before the point scales by 1000); literals; sections positive;negative;zero chosen on the rounded
-- value (an empty negative section falls back to the first, with its minus); E+/e- exponents; a
-- blank is empty text, a text stays itself, an empty pattern is the general number
WITH v AS (
  SELECT
    round(1.005::DECIMAL(38, 10), 2) AS r0,
    round(-0.001::DECIMAL(38, 10), 2) AS r3,
    round(0.5::DECIMAL(38, 10), 2) AS r4,
    round(5::DECIMAL(38, 10), 2) AS r5,
    round(5.125::DECIMAL(38, 10), 2) AS r7,
    round(0::DECIMAL(38, 10), 0) AS r8,
    CAST(5551234567 AS VARCHAR) AS phone,
    lpad(CAST(123456789 AS VARCHAR), 9, '0') AS ssn,
    lpad(CAST(5 AS VARCHAR), 4, '0') AS p4,
    floor(log10(123456)) AS e26
)
SELECT
  printf('%.2f', r0),
  CAST(round(2.5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  CAST(round(-2.5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  printf('%.2f', r3),
  regexp_replace(rtrim(printf('%.2f', r4), '0'), '^0\.', '.'),
  regexp_replace(rtrim(printf('%.2f', r5), '0'), '^0\.', '.'),
  regexp_replace(printf('%.2f', r5), '(\.\d)0$', '\1'),
  regexp_replace(printf('%.2f', r7), '(\.\d)0$', '\1'),
  CASE WHEN r8 = 0 THEN '' ELSE CAST(r8::DECIMAL(38, 0) AS VARCHAR) END,
  CAST(r8::DECIMAL(38, 0) AS VARCHAR),
  p4,
  left(p4, length(p4) - 3) || ',' || right(p4, 3),
  format('{:,}', 1234567),
  format('{:,}', round(1234567::DECIMAL(38, 10) / 1000, 0)::DECIMAL(38, 0)::BIGINT),
  format('{:,.1f}', 1234567890::DOUBLE),
  format('{:,.0f}', 1e20::DOUBLE),
  '(' || phone[1:3] || ') ' || phone[4:6] || '-' || phone[7:10],
  ssn[1:3] || '-' || ssn[4:5] || '-' || ssn[6:9],
  '$' || format('{:,.2f}', 1234.5::DOUBLE),
  'USD ' || CAST(round(1234.5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  printf('%.1f', round(0.256::DECIMAL(38, 10) * 100, 1)) || '%',
  CASE WHEN round(-5::DECIMAL(38, 10), 0) > 0 THEN CAST(5 AS VARCHAR)
       WHEN round(-5::DECIMAL(38, 10), 0) < 0 THEN '(' || CAST(abs(round(-5::DECIMAL(38, 10), 0))::DECIMAL(38, 0) AS VARCHAR) || ')'
       ELSE '0' END,
  CASE WHEN round(0::DECIMAL(38, 10), 0) > 0 THEN '0' WHEN round(0::DECIMAL(38, 10), 0) < 0 THEN '(0)' ELSE 'zero' END,
  CASE WHEN round(-0.001::DECIMAL(38, 10), 1) > 0 THEN printf('%.1f', round(-0.001::DECIMAL(38, 10), 1))
       WHEN round(-0.001::DECIMAL(38, 10), 1) < 0 THEN '(' || printf('%.1f', abs(round(-0.001::DECIMAL(38, 10), 1))) || ')'
       ELSE 'zero' END,
  CASE WHEN round(-5::DECIMAL(38, 10), 0) = 0 THEN 'z'
       ELSE CAST(round(-5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR) END,
  printf('%.2E', 0.000123::DOUBLE),
  printf('%.2f', round((123456 / 10 ^ e26)::DECIMAL(38, 10), 2)) || 'e' || CAST(e26::BIGINT AS VARCHAR),
  printf('%.2E', 9.996::DOUBLE),
  printf('%.2E', 0::DOUBLE),
  printf('%.1E', -123456::DOUBLE),
  coalesce(printf('%.2f', CAST(NULL AS DECIMAL(38, 10))), ''),
  'abc',
  CAST(1234.5678 AS VARCHAR)
FROM v
