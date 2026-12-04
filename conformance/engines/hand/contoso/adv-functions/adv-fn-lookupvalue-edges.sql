SELECT
  NOT EXISTS (SELECT 1 FROM Product WHERE Color = 'Purple'),
  (SELECT CASE WHEN count(DISTINCT Name) = 1 THEN min(Name) WHEN count(*) = 0 THEN NULL ELSE 'many' END FROM Product WHERE Color = 'Red'),
  (SELECT CASE WHEN count(DISTINCT Name) = 1 THEN min(Name) END FROM Product WHERE Color = 'Red' AND CategoryKey = 2)
