-- CONTAINS compares with = (BLANK() = ""); CONTAINSROW and IN compare strictly, case-insensitive;
-- VALUES(Product[Color]) has the blank row's blank
SELECT
  EXISTS (SELECT 1 FROM Product WHERE Color IS NULL OR Color = ''),
  EXISTS (SELECT 1 FROM Product WHERE Color IS NULL OR Color = ''),
  EXISTS (SELECT 1 FROM Product WHERE Color = ''),
  EXISTS (SELECT 1 FROM (SELECT Color FROM Product UNION ALL SELECT NULL) WHERE Color IS NULL),
  EXISTS (SELECT 1 FROM Product WHERE lower(Color) = 'céladon')
