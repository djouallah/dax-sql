-- the StoreProfile Format values: the stored ones (the empty text among them) and the blank
-- (a missing format, merged with the blank row of the one-to-one relationship)
SELECT DISTINCT Format FROM (SELECT Format FROM StoreProfile UNION ALL SELECT NULL)
ORDER BY Format COLLATE en_us NULLS FIRST
