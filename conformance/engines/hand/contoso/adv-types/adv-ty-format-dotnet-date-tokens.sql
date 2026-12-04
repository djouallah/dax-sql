-- .NET-style tokens in FORMAT: HH hours, mm after hours minutes, MM month, MMM short month, H hours;
-- tt is no token: written as is
WITH d AS (SELECT TIMESTAMP '2024-03-05 19:08:09' AS t)
SELECT strftime(t, '%H:%M'), strftime(t, '%b'), strftime(t, '%Y-%m-%d'), 'tt', strftime(t, '%d.%m.%Y %H:%M:%S'), strftime(t, '%-H:%M')
FROM d
