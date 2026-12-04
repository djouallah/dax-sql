-- CONTAINS compares text without case and numbers by value.
SELECT EXISTS (SELECT 1 FROM Product WHERE lower(Color) = lower('Red') AND CategoryKey = 2),
       EXISTS (SELECT 1 FROM Product WHERE lower(Color) = lower('Red') AND CategoryKey = 3),
       EXISTS (SELECT 1 FROM Product WHERE lower(Color) = lower('rEd') AND Price = 50.0)
