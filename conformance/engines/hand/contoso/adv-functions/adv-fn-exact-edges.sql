-- EXACT compares text, case-sensitive; blank is '', numbers as text.
SELECT coalesce(NULL, '') = '', 'a' = 'A', CAST(1 AS VARCHAR) = '1', CAST(CAST(1.0 AS BIGINT) AS VARCHAR) = '1', 'a ' = 'a', coalesce(NULL, '') = coalesce(NULL, '')
