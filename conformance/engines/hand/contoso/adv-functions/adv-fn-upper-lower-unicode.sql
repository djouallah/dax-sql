-- UPPER keeps the sharp s; LOWER of BLANK is blank.
SELECT replace(upper('straße'), 'ẞ', 'ß'), lower('ÉCOLE'), upper('σοφία'), CAST(1.5 AS VARCHAR), CAST(NULL AS VARCHAR), lower('İ')
