-- Text = ignores case (ß folding to ss) but not accents.
WITH t(a, b) AS (VALUES ('Ünïcorn', 'ünïcorn'), ('É', 'é'), ('ß', 'SS'), ('Ø', 'ø')),
f AS (SELECT a, lower(replace(replace(a, 'ß', 'ss'), 'ẞ', 'ss')) = lower(replace(replace(b, 'ß', 'ss'), 'ẞ', 'ss')) AS eq FROM t)
SELECT (SELECT eq FROM f WHERE a = 'Ünïcorn'), (SELECT eq FROM f WHERE a = 'É'), (SELECT eq FROM f WHERE a = 'ß'), (SELECT eq FROM f WHERE a = 'Ø')
