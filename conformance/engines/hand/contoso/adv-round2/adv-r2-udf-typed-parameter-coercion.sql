-- Decimals converted to integers (halves away from zero), a number converted to text.
SELECT round(2.5)::BIGINT, round(-2.5)::BIGINT, round(3.7)::BIGINT, CAST(12 AS VARCHAR) || '!'
