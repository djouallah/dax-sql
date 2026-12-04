-- Power BI's text order: hyphens ignored (a hyphenated text after its twin), then symbols (by code point) before
-- digits before letters, letters by their base letter (ß as ss), then accents, then case (lower first)
WITH t(t) AS (VALUES ('apple'), ('Apple2'), (' leading'), ('apple pie'), ('apple-pie'), ('applepie'), ('9 lives'), ('#tag'),
    ('@at'), ('~t'), ('apple_pie'), ('apples'), ('Äpple'), ('$5'), ('(x)')),
k AS (
  SELECT t, list_reduce(list_transform(regexp_extract_all(replace(t, '-', ''), '.'), lambda ch: CASE
      WHEN regexp_matches(ch, '^[0-9]$') THEN chr(2) || ch
      WHEN lower(ch) <> upper(ch) OR ch = 'ß' THEN regexp_replace(
        replace(replace(translate(strip_accents(lower(ch)), 'øł', 'ol'), 'ß', 'ss'), 'æ', 'ae'), '(.)', chr(3) || '\1', 'g')
      ELSE chr(1) || ch END), lambda a, b: a || b, '') AS primary_key,
    lower(nfc_normalize(replace(t, '-', ''))) AS accent_key, contains(t, '-') AS hyphen
  FROM t)
SELECT t FROM k ORDER BY primary_key, accent_key, hyphen, t DESC
