-- Product's codes and its blank row (Product is on the one side of Sales' relationship), in the
-- culture's word order: hyphens and apostrophes ignored, a string with them after its equal without
SELECT Code FROM (SELECT Code FROM Product UNION SELECT NULL) AS c
ORDER BY Code IS NOT NULL, replace(replace(Code, '-', ''), '''', '') COLLATE en_us, length(Code), Code COLLATE en_us
