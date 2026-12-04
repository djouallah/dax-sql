-- DISTINCTCOUNT counts the blank (Store's blank row's, an empty owner's) as a value
SELECT (SELECT COUNT(*) FROM "Edge"),
       (SELECT COUNT(DISTINCT "Owner UPN") + 1 FROM "Store"),
       (SELECT SUM("Amount") - SUM("Cost") FROM "Sales")
