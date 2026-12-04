-- A table constructor of a number, a text and a decimal: the column is text.
SELECT v, length(v)
FROM (VALUES ('1'), ('a'), ('2.5')) t(v)
ORDER BY length(v)
