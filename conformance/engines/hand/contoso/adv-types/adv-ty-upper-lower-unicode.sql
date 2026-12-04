-- UPPER/LOWER: simple (one character to one character) case mapping; the sharp s has no capital.
SELECT replace(upper(replace('straße', 'ß', chr(57344))), chr(57344), 'ß'), length(lower('İ')),
       replace(upper(replace('ß', 'ß', chr(57344))), chr(57344), 'ß'), upper('éàç'), lower('ÀÉÎ'), upper('ﬁ'),
       length(replace(upper(replace('straße', 'ß', chr(57344))), chr(57344), 'ß')), lower('ΣΑΣ'), upper('ı')
