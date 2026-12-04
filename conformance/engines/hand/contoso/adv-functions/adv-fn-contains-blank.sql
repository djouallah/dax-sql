-- CONTAINSROW and IN compare strictly (blank is not 0); CONTAINS of blank; text compares ignore case.
SELECT
  EXISTS (SELECT 1 FROM Staff WHERE ManagerKey IS NULL),
  EXISTS (SELECT 1 FROM Staff WHERE ManagerKey = 0),
  EXISTS (SELECT 1 FROM Staff WHERE ManagerKey IS NULL),
  EXISTS (SELECT 1 FROM Staff WHERE ManagerKey = 0),
  EXISTS (SELECT 1 FROM Product WHERE lower(Color) = lower('red'))
