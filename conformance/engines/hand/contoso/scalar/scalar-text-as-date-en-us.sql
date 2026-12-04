WITH a(d) AS (SELECT strptime('March 5, 2024', '%B %-d, %Y')), b(d) AS (SELECT strptime('3/5/2024', '%-m/%-d/%Y'))
SELECT year(a.d), month(a.d), day(b.d), month(b.d) FROM a, b
