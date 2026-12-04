-- 1/0 (infinity) counts as an error for ISERROR.
SELECT TRY_CAST('x' AS DOUBLE) IS NULL, true, isinf(1::DOUBLE / 0), false, true, 7, TRY_CAST('2024-02-30' AS DATE) IS NULL
