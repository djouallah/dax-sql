-- Path functions over text paths.
SELECT CAST(NULL AS BIGINT),  -- PATHLENGTH(BLANK()) is blank
       len(string_split('a|b|c', '|'))::BIGINT,
       CASE WHEN len(string_split('a|b|c', '|')) >= 4 THEN string_split('a|b|c', '|')[4] END,
       string_split('a|b|c', '|')[len(string_split('a|b|c', '|'))],
       list_contains(string_split('a|b|c', '|'), 'b'),
       list_contains(string_split('a|bc', '|'), 'b')
