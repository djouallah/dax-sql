-- IN compares text without case and numbers by value.
SELECT EXISTS (SELECT 1 FROM Category WHERE CategoryKey = 1 AND lower(Category) = lower('Bikes')),
       EXISTS (SELECT 1 FROM Category WHERE CategoryKey = 1.0 AND lower(Category) = lower('BIKES')),
       EXISTS (SELECT 1 FROM Category WHERE CategoryKey = 2 AND lower(Category) = lower('Bikes'))
