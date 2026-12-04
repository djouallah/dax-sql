-- COMBIN(n, k) = n! / (k! (n - k)!), COMBINA(n, k) = COMBIN(n + k - 1, k), PERMUT(n, k) = n! / (n - k)!,
-- each argument rounded to a whole number first.
WITH a(col, n, k) AS (VALUES ('combin', 8, 2), ('combina', 4 + 3 - 1, 3), ('permut', 100, 3), ('combinfrac', round(8.9)::INT, round(2.5)::INT), ('zero', 5, 0)),
v AS (SELECT col, n, k,
             (SELECT coalesce(product(n - i), 1) FROM range(k) t(i)) AS perm,
             (SELECT coalesce(product(i + 1), 1) FROM range(k) t(i)) AS kfact
      FROM a)
SELECT (SELECT perm / kfact FROM v WHERE col = 'combin'), (SELECT perm / kfact FROM v WHERE col = 'combina'),
       (SELECT perm FROM v WHERE col = 'permut'), (SELECT perm / kfact FROM v WHERE col = 'combinfrac'),
       (SELECT perm / kfact FROM v WHERE col = 'zero')
