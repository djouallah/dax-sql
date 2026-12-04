-- replace the (ProductKey mod 3 + 1)-th '-' of 'a-b-c-d' with '+'
SELECT Name,
       CASE WHEN n <= 3
            THEN array_to_string(list_slice(parts, 1, n), '-') || '+' || array_to_string(list_slice(parts, n + 1, 4), '-')
            ELSE 'a-b-c-d' END
FROM (SELECT Name, ProductKey % 3 + 1 AS n, string_split('a-b-c-d', '-') AS parts FROM Product)
ORDER BY Name
