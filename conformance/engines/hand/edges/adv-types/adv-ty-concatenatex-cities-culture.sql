-- the distinct cities (blank: the null city and Customer's blank row, one value), culture order
SELECT string_agg(coalesce(City, ''), '; ' ORDER BY City COLLATE en_us NULLS FIRST)
FROM (SELECT City FROM Customer UNION SELECT NULL) AS c
