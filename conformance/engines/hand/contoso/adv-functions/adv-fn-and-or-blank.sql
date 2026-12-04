-- DAX logic: a blank operand is FALSE; numbers are true when not zero.
SELECT coalesce(NULL::BOOLEAN, false) AND true,
       coalesce(NULL::BOOLEAN, false) OR coalesce(NULL::BOOLEAN, false),
       NOT coalesce(NULL::BOOLEAN, false),
       coalesce(NULL::BOOLEAN, false) AND true,
       coalesce(NULL::BOOLEAN, false) OR true,
       (1 <> 0) AND (2 <> 0),
       (0 <> 0) OR (0 <> 0)
