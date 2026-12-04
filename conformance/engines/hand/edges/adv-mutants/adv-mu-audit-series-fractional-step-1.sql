-- the series as doubles, each value the previous one plus the step, while it does not pass the end
WITH RECURSIVE a(v) AS (SELECT 0.0::DOUBLE UNION ALL SELECT v + 0.1::DOUBLE FROM a WHERE v + 0.1::DOUBLE <= 1.0::DOUBLE),
b(v) AS (SELECT -0.3::DOUBLE UNION ALL SELECT v + 0.1::DOUBLE FROM b WHERE v + 0.1::DOUBLE <= 0.3::DOUBLE)
SELECT (SELECT COUNT(*) FROM a), (SELECT MAX(v) FROM a), (SELECT COUNT(*) FROM b), (SELECT SUM(v) FROM b)
