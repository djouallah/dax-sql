SELECT count(Name), count(Name), min(Name), max(Color), nullif(count(*) FILTER (WHERE Color IS NULL OR Color = ''), 0) FROM Product
