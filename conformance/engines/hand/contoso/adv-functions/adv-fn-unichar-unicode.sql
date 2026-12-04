-- UNICHAR/UNICODE; UNICODE of empty text is blank; LEN counts UTF-16 code units.
SELECT chr(65), chr(8364), chr(128512), unicode('€uro'), unicode(chr(128512)), CAST(NULL AS INTEGER), 'err',
       length(chr(128512)) + (CASE WHEN unicode(chr(128512)) > 65535 THEN 1 ELSE 0 END)
