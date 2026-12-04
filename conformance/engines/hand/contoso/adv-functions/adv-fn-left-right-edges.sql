SELECT left('abc', 1), right('abc', 1), left('abc', 0), left('abc', 9), right(CAST(12345 AS VARCHAR), 2), left(NULL::VARCHAR, 2), left(CAST(1.5 AS VARCHAR), 3), 'err'
