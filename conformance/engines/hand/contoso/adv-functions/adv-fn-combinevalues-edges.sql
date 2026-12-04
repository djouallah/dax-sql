-- COMBINEVALUES: blank as empty text, numbers and TRUE as DAX prints them, a date as M/D/YYYY;
-- all-blank operands still give the delimiters, not a blank.
SELECT concat_ws('|', 'a', coalesce(NULL, ''), 'c'),
       concat_ws(',', 1::VARCHAR, 2.5::VARCHAR, 'TRUE'),
       concat_ws('-', strftime(DATE '2024-01-02', '%-m/%-d/%Y'), 'x'),
       concat_ws('|', coalesce(NULL, ''), coalesce(NULL, '')) IS NULL
