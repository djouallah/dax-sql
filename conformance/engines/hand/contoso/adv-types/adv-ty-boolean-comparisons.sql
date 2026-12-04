-- TRUE > FALSE; a blank is FALSE under =; a number as a boolean is TRUE when it is not 0.
SELECT true > false, false = coalesce(NULL::BOOLEAN, false), true = true, NOT (0 <> 0), NOT (5 <> 0),
       CASE WHEN 2 <> 0 THEN 't' ELSE 'f' END, CASE WHEN 0.0001 <> 0 THEN 't' ELSE 'f' END,
       (1 <> 0) AND (0 <> 0), (0 <> 0) OR (-1 <> 0), true AND (3 <> 0)
