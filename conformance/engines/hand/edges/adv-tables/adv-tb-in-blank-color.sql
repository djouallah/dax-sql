-- IN compares strictly: only the blank color, not the empty one
SELECT DISTINCT Color FROM (SELECT Color FROM Product UNION ALL SELECT NULL) WHERE Color IS NULL
