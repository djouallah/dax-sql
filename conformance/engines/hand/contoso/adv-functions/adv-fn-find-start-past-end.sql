-- FIND from a start past the text's end: not found (an error, or the NotFoundValue)
SELECT CASE WHEN 10 > length('abc') THEN -99 END, CASE WHEN 10 > length('abc') THEN -1 END
