-- REPT rounds the count; REPT of BLANK is blank
SELECT repeat('ab', 0), repeat('ab', CAST(round(2.7) AS INTEGER)), repeat(CAST(12 AS VARCHAR), 3), repeat(NULL, 3), repeat('', 5), 'err'
