-- text read as a number (en-US: thousands separators allowed); not a number: an error
SELECT ProductKey, Code, v, coalesce(v, -1)
FROM (SELECT ProductKey, Code, TRY_CAST(replace(Code, ',', '') AS DOUBLE) AS v FROM Product) AS p
ORDER BY ProductKey
