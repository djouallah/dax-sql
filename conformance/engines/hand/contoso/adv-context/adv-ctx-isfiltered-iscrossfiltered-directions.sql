-- A filter on Product[Color]: filtered Color (and so Product); cross-filtered the other Product
-- columns and Sales (downstream); not Category (upstream) nor Customer (no bidirectional path).
SELECT true, false, true, true, true, false, false, true
