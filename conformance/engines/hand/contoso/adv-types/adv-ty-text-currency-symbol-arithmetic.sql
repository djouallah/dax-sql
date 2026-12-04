-- a text in arithmetic reads as a number, a currency symbol allowed
SELECT CAST(replace(trim('$5'), '$', '') AS DOUBLE) + 0
