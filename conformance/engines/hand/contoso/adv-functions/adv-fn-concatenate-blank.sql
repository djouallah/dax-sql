-- CONCATENATE / & of two blanks is blank; numbers and booleans as text.
SELECT NULLIF(coalesce(NULL::VARCHAR, '') || coalesce(NULL::VARCHAR, ''), ''),
       NULLIF(coalesce(NULL::VARCHAR, '') || coalesce(NULL::VARCHAR, ''), '') IS NULL,
       1::VARCHAR || 2::VARCHAR,
       'FALSE' || 'x',
       NULLIF(coalesce(NULL::VARCHAR, '') || coalesce(NULL::VARCHAR, ''), '') IS NULL
