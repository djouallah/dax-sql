SELECT regexp_replace(regexp_replace('  a   b  ', ' +', ' ', 'g'), '^ | $', '', 'g'),
  length(regexp_replace(regexp_replace('  a   b  ', ' +', ' ', 'g'), '^ | $', '', 'g')),
  length(regexp_replace(regexp_replace(chr(9) || 'a' || chr(9), ' +', ' ', 'g'), '^ | $', '', 'g')),
  length(regexp_replace(regexp_replace(chr(160) || 'a' || chr(160), ' +', ' ', 'g'), '^ | $', '', 'g')),
  CAST(12 AS VARCHAR),
  regexp_replace(NULL::VARCHAR, ' +', ' ', 'g')
