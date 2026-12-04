-- The distinct cities (no blank row), ascending, joined by ', '.
SELECT string_agg(City, ', ' ORDER BY City) FROM (SELECT DISTINCT City FROM Customer)
