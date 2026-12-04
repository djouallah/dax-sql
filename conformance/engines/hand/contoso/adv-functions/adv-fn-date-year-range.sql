-- DATE past 9999: an error (blank by IFERROR); a year below 1900 is added to 1900.
SELECT CAST(NULL AS TIMESTAMP), CAST(make_date(-1 + 1900, 1, 1) AS TIMESTAMP), TIMESTAMP '9999-12-31'
