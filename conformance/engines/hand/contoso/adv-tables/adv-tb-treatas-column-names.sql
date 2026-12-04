-- {"Red", "Blue"} crossed with {2024}.
SELECT c, y FROM (VALUES ('Red'), ('Blue')) a(c), (VALUES (2024)) b(y) ORDER BY c
