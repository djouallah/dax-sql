-- VALUE: separators, spaces, exponent, currency and parentheses parse; a percent sign or letters are errors (caught: -1).
SELECT CAST(replace('1,234.5', ',', '') AS DOUBLE), CAST(trim(' 12 ') AS DOUBLE), CAST('1e3' AS DOUBLE),
       CAST(ltrim('$10', '$') AS DOUBLE), -1,
       -CAST(trim('(5)', '()') AS DOUBLE), CAST(date_diff('day', DATE '1899-12-30', DATE '2024-01-01') AS DOUBLE),
       -1, 7
