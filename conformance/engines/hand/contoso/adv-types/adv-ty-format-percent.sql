-- percent: a % after a digit placeholder scales by 100, an escaped % or one before the digits does
-- not; half away from zero; a value that rounds to zero has no minus sign; sections pos;neg;zero
SELECT
  CAST(round(0.5::DECIMAL(38, 10) * 100, 0)::DECIMAL(38, 0) AS VARCHAR) || '%',
  CAST(round(-0.005::DECIMAL(38, 10) * 100, 1)::DECIMAL(38, 1) AS VARCHAR) || '%',
  CAST(round(1::DECIMAL(38, 10) * 100, 2)::DECIMAL(38, 2) AS VARCHAR) || '%',
  CAST(round(0.12345::DECIMAL(38, 10) * 100, 2)::DECIMAL(38, 2) AS VARCHAR) || '%',
  CASE WHEN 0 > 0 THEN CAST(round(0 * 100, 0) AS VARCHAR) || '%' WHEN 0 < 0 THEN '-' || CAST(round(0 * 100, 0) AS VARCHAR) || '%' ELSE 'zero' END,
  CAST(round(0.00049::DECIMAL(38, 10) * 100, 1)::DECIMAL(38, 1) AS VARCHAR) || '%',
  CAST(round(-0.0004::DECIMAL(38, 10) * 100, 0)::DECIMAL(38, 0) AS VARCHAR) || '%',
  '%' || CAST(round(0.5::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  CAST(round(0.5::DECIMAL(38, 10), 1)::DECIMAL(38, 1) AS VARCHAR) || '%',
  CAST(round(-0.125::DECIMAL(38, 10) * 100, 2)::DECIMAL(38, 2) AS VARCHAR) || '%'
