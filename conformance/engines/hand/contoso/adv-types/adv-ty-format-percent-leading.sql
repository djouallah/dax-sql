-- a % before the digit placeholders is a literal (no scaling); one after them scales by 100
SELECT
  '%' || CAST(round(0.5::DECIMAL(38, 10), 1)::DECIMAL(38, 1) AS VARCHAR),
  '%' || CAST(round(0.25::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  '%' || CAST(round(12::DECIMAL(38, 10), 0)::DECIMAL(38, 0) AS VARCHAR),
  '%' || CAST(round(0.5::DECIMAL(38, 10) * 100, 0)::DECIMAL(38, 0) AS VARCHAR) || '%',
  CAST(round(0.5::DECIMAL(38, 10) * 100, 0)::DECIMAL(38, 0) AS VARCHAR) || ' %',
  '%' || format('{:,.0f}', round(3::DECIMAL(38, 10), 0))
