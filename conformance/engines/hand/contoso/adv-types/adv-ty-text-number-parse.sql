-- texts in arithmetic: spaces trimmed, exponents, signs, a leading dot and leading zeros read
SELECT CAST(trim(' 3 ') AS DOUBLE) + 1, CAST('1e3' AS DOUBLE) + 0, CAST('-.5' AS DOUBLE) * 2,
       CAST('+7' AS DOUBLE) + 0, CAST('0012' AS DOUBLE) + 0, CAST('1E-2' AS DOUBLE) * 100
