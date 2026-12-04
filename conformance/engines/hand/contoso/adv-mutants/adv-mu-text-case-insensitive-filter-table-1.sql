-- Texts differing only in case are one value.
WITH u(c) AS (VALUES ('Red'), ('RED'), ('red'), ('Blue')), u2(c) AS (VALUES ('Red'), ('RED'))
SELECT (SELECT count(DISTINCT lower(c)) FROM u), (SELECT count(DISTINCT lower(c)) FROM u), (SELECT count(DISTINCT lower(c)) FROM u2)
