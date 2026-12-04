-- a text in arithmetic reads as a number, thousands separators allowed
SELECT CAST(replace(trim('1,000'), ',', '') AS DOUBLE) + 0
