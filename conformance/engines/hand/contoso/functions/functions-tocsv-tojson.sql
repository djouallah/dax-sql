-- TOCSV and TOJSON of the three products with the lowest keys (key, name): a header line and a
-- line a row; JSON with tab indents. The rows come out in descending key order.
WITH t AS (SELECT ProductKey AS k, Name AS n FROM Product ORDER BY ProductKey LIMIT 3)
SELECT '[Key],[Name]' || chr(10) || (SELECT string_agg(k || ',' || n, chr(10) ORDER BY k DESC) FROM t),
       '{' || chr(10) || chr(9) || '"header": ["[Key]", "[Name]"],' || chr(10) || chr(9) || '"rowCount": ' || (SELECT count(*) FROM t) || ','
         || chr(10) || chr(9) || '"data": [' || chr(10)
         || (SELECT string_agg(chr(9) || chr(9) || '[' || k || ', "' || n || '"]', ',' || chr(10) ORDER BY k DESC) FROM t)
         || chr(10) || chr(9) || ']' || chr(10) || '}'
