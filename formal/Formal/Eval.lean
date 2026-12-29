/-
The plan's meaning: a plan (its JSON, conformance/tools/formal.mjs) evaluated over tables of rows.
The relations run the operators of Core.lean. The scalars:

- the plan's own operators (`pop`) with NULL as SQL has it;
- an aggregate over no rows: the value the plan holds it has (`none`: passes/decorrelate.js);
- DAX's operators (`op`) and functions (`fn`), there before `standard`, mostly uninterpreted: a
  function of their name and arguments made up from the instance's seed (`standIn`). A pass that
  does not rewrite them keeps the answer whatever they mean. DAX's logic (&&, ||, NOT), its
  comparisons (a blank as the other side's 0, "" or FALSE), ==, ISBLANK and COALESCE are DAX's;
- a standard function (`call`) uninterpreted too, NULL for a NULL argument where the plan holds
  it strict (passes/outer.js); ERROR is DAX's error; ABS, FLOOR, LENGTH, LEAST, a day's or year's
  start, days added and days between as the DuckDB dialect writes them (`callKnown`).

An answer the plan leaves open (ROW_NUMBER among ties, a limit inside ties) is an error that
starts NONDET; what the evaluator does not model, one that starts UNMODELED. Neither is compared.
Division is IEEE's (1 / 0 is infinity, 0 / 0 NaN), as the dialects write `div`.
-/
import Lean.Data.Json
import Formal.Core

namespace Formal
open Lean

-- --- JSON ------------------------------------------------------------------------------------------

def jget (j : Json) (k : String) : Json := j.getObjValD k
def jstr (j : Json) (k : String) : String :=
  match jget j k with
  | .str s => s
  | _ => ""
def jarr (j : Json) (k : String) : List Json :=
  match jget j k with
  | .arr a => a.toList
  | _ => []
def jnat (j : Json) : Nat :=
  match j with
  | .num n => n.mantissa.toNat
  | _ => 0
def jbool (j : Json) (k : String) : Bool :=
  match jget j k with
  | .bool b => b
  | _ => false
def jnull : Json → Bool
  | .null => true
  | _ => false
def elems : Json → List Json
  | .arr a => a.toList
  | _ => []

def numOf (n : JsonNumber) : Value :=
  if n.exponent == 0 then .int n.mantissa
  else
    let f := Float.ofScientific n.mantissa.natAbs true n.exponent
    .num (if n.mantissa < 0 then -f else f)

/-- A constant: of its type `t` (an integer past a double's precision comes as text). -/
def valueOf (t : String) : Json → Value
  | .null => .null
  | .bool b => .bool b
  | .num n => numOf n
  | .str s =>
    if t == "int" then
      match s.toInt? with
      | some i => .int i
      | none => .str s
    else .str s
  | _ => .err "UNMODELED: a constant of no kind"

-- --- rows ------------------------------------------------------------------------------------------

def lookup (row : Row) (id : Nat) : Value :=
  match row.find? (fun p => p.1 == id) with
  | some p => p.2
  | none => .err s!"UNMODELED: column {id} is not in scope"

def vals (row : Row) : List Value := row.map (·.2)

def firstErr : List Value → Option Value
  | [] => none
  | v :: vs => if v.isErr then some v else firstErr vs

def withIdx {α : Type} (xs : List α) : List (Nat × α) := (List.range xs.length).zip xs

def insertBy {α : Type} (lt : α → α → Bool) (x : α) : List α → List α
  | [] => [x]
  | y :: ys => if lt x y then x :: y :: ys else y :: insertBy lt x ys

/-- Sorted, stable: rows of equal keys keep their order. -/
def sortBy {α : Type} (lt : α → α → Bool) (xs : List α) : List α :=
  xs.foldl (fun acc x => insertBy lt x acc) []

def addTo (k : List Value) (r : Row) : List (List Value × List Row) → List (List Value × List Row)
  | [] => [(k, [r])]
  | g :: gs => if listSame g.1 k then (g.1, g.2 ++ [r]) :: gs else g :: addTo k r gs

def groupBy (keyOf : Row → List Value) (rs : List Row) : List (List Value × List Row) :=
  rs.foldl (fun acc r => addTo (keyOf r) r acc) []

def dedupRows (rs : List Row) : List Row :=
  rs.foldl (fun acc r => if acc.any (fun s => listSame (vals s) (vals r)) then acc else acc ++ [r]) []

def dedupVals (vs : List Value) : List Value :=
  vs.foldl (fun acc v => if acc.any (vsame v) then acc else acc ++ [v]) []

def idxOf (xs : List String) (s : String) : Option Nat :=
  (withIdx xs).findSome? (fun (i, x) => if x == s then some i else none)

-- --- uninterpreted functions -----------------------------------------------------------------------

def dates : List String := ["2020-01-01 00:00:00", "2020-01-02 00:00:00", "2021-03-01 00:00:00"]

/-- A function of its name and arguments, made up from the seed: of type `t`; NULL for a NULL
argument when `strict`; never NULL when `nn` (the plan holds the value never blank). -/
def standIn (seed name t : String) (strict nn : Bool) (args : List Value) : Value :=
  match firstErr args with
  | some e => e
  | none =>
    if strict && args.any Value.isNull then .null
    else
      let h := hash (seed ++ "|" ++ name ++ "|" ++ ",".intercalate (args.map canon))
      let n := (h % 7).toNat
      if !nn && !strict && n == 0 then .null
      else match t with
        | "bool" => .bool (h % 2 == 0)
        | "string" => .str ("s" ++ toString (h % 5).toNat)
        | "datetime" => .str (dates.getD ((h % 3).toNat) "")
        | "blank" => .null
        | _ => .int ((Int.ofNat n) - 3)

-- --- arithmetic and comparison ---------------------------------------------------------------------

def arith (op : String) (a b : Value) : Option Value :=
  match a, b with
  | .int x, .int y =>
    (match op with
     | "add" => some (.int (x + y))
     | "sub" => some (.int (x - y))
     | "mul" => some (.int (x * y))
     | "div" => some (.num (Float.ofInt x / Float.ofInt y))
     | _ => none)
  | _, _ =>
    match a.toFloat?, b.toFloat? with
    | some x, some y =>
      (match op with
       | "add" => some (.num (x + y))
       | "sub" => some (.num (x - y))
       | "mul" => some (.num (x * y))
       | "div" => some (.num (x / y))
       | _ => none)
    | _, _ => none

def cmpOp (op : String) (o : Ordering) : Bool :=
  match op with
  | "lt" => o == .lt
  | "le" => o != .gt
  | "gt" => o == .gt
  | "ge" => o != .lt
  | "ne" => o != .eq
  | _ => o == .eq

/-- A blank in a DAX comparison: the other side's 0, "" or FALSE. -/
def daxDefault : Value → Value
  | .bool _ => .bool false
  | .str _ => .str ""
  | .num _ => .num 0
  | _ => .int 0

def daxTruth : Value → Bool
  | .bool b => b
  | .int i => i != 0
  | .num f => f != 0
  | _ => false

def nonZero (n : Nat) : Value := if n == 0 then .null else .int n

def sumVals (vs : List Value) : Value :=
  match vs with
  | [] => .null
  | v :: rest => rest.foldl (fun acc x => (arith "add" acc x).getD (.err "UNMODELED: a sum of no number")) v

def minVals (vs : List Value) (want : Ordering) : Value :=
  match vs with
  | [] => .null
  | v :: rest => rest.foldl (fun acc x => if cmpV x acc == want then x else acc) v

def castV (to : String) (v : Value) : Value :=
  match v, to with
  | .null, _ => .null
  | .int i, "double" => .num (Float.ofInt i)
  | .int i, "decimal" => .num (Float.ofInt i)
  | .int i, "currency" => .num (Float.ofInt i)
  | .int i, "int" => .int i
  | .num f, "double" => .num f
  | .num f, "decimal" => .num f
  | .num f, "currency" => .num f
  | .str s, "string" => .str s
  | .bool b, "bool" => .bool b
  | .str s, "datetime" => .str s
  | .num f, "int" =>
    -- To the nearest whole number. A half is left open (a double's goes to the even one, a
    -- decimal's away from zero), and one past a BIGINT is uninterpreted.
    if f.isNaN || Float.abs f >= 9223372036854775808.0 then standIn "" "cast:int" to true false [v]
    else if f - Float.floor f == 0.5 then .err "UNMODELED: a half as a whole number"
    else .int (floatToInt (Float.round f))
  | _, _ => standIn "" ("cast:" ++ to) to true false [v]

-- --- dates and the standard functions the evaluator knows ------------------------------------------

/-- Days since 1970-01-01 of a civil date (H. Hinnant's days_from_civil). -/
def daysFromCivil (y0 m d : Nat) : Int :=
  let y : Int := if m ≤ 2 then (y0 : Int) - 1 else y0
  let era := Int.fdiv y 400
  let yoe := y - era * 400
  let mp : Int := if m > 2 then (m : Int) - 3 else (m : Int) + 9
  let doy := Int.fdiv (153 * mp + 2) 5 + (d : Int) - 1
  let doe := yoe * 365 + Int.fdiv yoe 4 - Int.fdiv yoe 100 + doy
  era * 146097 + doe - 719468

def civilFromDays (z0 : Int) : Int × Int × Int :=
  let z := z0 + 719468
  let era := Int.fdiv z 146097
  let doe := z - era * 146097
  let yoe := Int.fdiv (doe - Int.fdiv doe 1460 + Int.fdiv doe 36524 - Int.fdiv doe 146096) 365
  let y := yoe + era * 400
  let doy := doe - (365 * yoe + Int.fdiv yoe 4 - Int.fdiv yoe 100)
  let mp := Int.fdiv (5 * doy + 2) 153
  let d := doy - Int.fdiv (153 * mp + 2) 5 + 1
  let m := if mp < 10 then mp + 3 else mp - 9
  (if m ≤ 2 then y + 1 else y, m, d)

/-- A date and time as the plan holds it, 'YYYY-MM-DD HH:MM:SS' (or a date): its day and second. -/
def parseDT (s : String) : Option (Int × Nat) := do
  guard (s.length ≥ 10)
  let y ← (s.take 4).toNat?
  let m ← ((s.drop 5).take 2).toNat?
  let d ← ((s.drop 8).take 2).toNat?
  let t ← if s.length ≥ 19 then do
      let hh ← ((s.drop 11).take 2).toNat?
      let mi ← ((s.drop 14).take 2).toNat?
      let ss ← ((s.drop 17).take 2).toNat?
      pure (hh * 3600 + mi * 60 + ss)
    else pure 0
  pure (daysFromCivil y m d, t)

def pad (n : Int) (w : Nat) : String :=
  let s := toString n.toNat
  "".pushn '0' (w - s.length) ++ s

def fmtDT (days : Int) (secs : Nat) : String :=
  let (y, m, d) := civilFromDays days
  s!"{pad y 4}-{pad m 2}-{pad d 2} {pad (Int.ofNat (secs / 3600)) 2}:{pad (Int.ofNat (secs % 3600 / 60)) 2}:{pad (Int.ofNat (secs % 60)) 2}"

def isNumOrDate : Value → Bool
  | .int _ => true
  | .num _ => true
  | .str s => (parseDT s).isSome
  | _ => false

def dateTrunc (year : Bool) (s : String) : Option Value :=
  (parseDT s).map (fun (dd, _) =>
    if year then
      let (y, _, _) := civilFromDays dd
      .str (fmtDT (daysFromCivil y.toNat 1 1) 0)
    else .str (fmtDT dd 0))

def addDays (s : String) (n : Int) : Option Value :=
  (parseDT s).map (fun (dd, ss) => .str (fmtDT (dd + n) ss))

def dayDiff (x y : String) : Option Value :=
  match parseDT x, parseDT y with
  | some (dx, _), some (dy, _) => some (.int (dy - dx))
  | _, _ => none

/-- A standard function the evaluator gives its meaning, as the DuckDB dialect writes it (none: the
function stays uninterpreted). Its arguments hold no error. -/
def callKnown (name : String) (vs : List Value) : Option Value :=
  let a := vs.getD 0 .null
  let b := vs.getD 1 .null
  if name == "least" then
    let nn := vs.filter (fun v => !v.isNull)
    if nn.all isNumOrDate then some (minVals nn .lt) else none
  else if a.isNull || ((name == "add_days" || name == "date_diff_day") && b.isNull) then
    (if ["abs", "floor", "length", "date_trunc_day", "date_trunc_year", "add_days", "date_diff_day"].contains name then some .null else none)
  else
    match name, a, b with
    | "abs", .int i, _ => some (.int (Int.ofNat i.natAbs))
    | "abs", .num f, _ => some (.num (Float.abs f))
    | "floor", .int i, _ => some (.int i)
    | "floor", .num f, _ => some (.num (Float.floor f))
    | "length", .str s, _ => some (.int (Int.ofNat (s.foldl (fun n c => n + (if c.val ≥ 0x10000 then 2 else 1)) 0)))
    | "date_trunc_day", .str s, _ => dateTrunc false s
    | "date_trunc_year", .str s, _ => dateTrunc true s
    | "add_days", .str s, .int n => addDays s n
    | "add_days", .str s, .num f => addDays s (floatToInt (Float.round f))
    | "date_diff_day", .str x, .str y => dayDiff x y
    | _, _, _ => none

-- --- order -------------------------------------------------------------------------------------------

structure Term where
  e : Json
  desc : Bool
  mode : String
  blanks : String
  t : String

def termOf (j : Json) : Term :=
  { e := jget j "e", desc := jbool j "desc", mode := jstr j "mode", blanks := jstr j "blanks", t := jstr j "t" }

def isNumT (t : String) : Bool := t == "int" || t == "double" || t == "decimal" || t == "currency"

def nullsAt (first desc : Bool) (a b : Value) : Ordering :=
  match a.isNull, b.isNull with
  | true, true => .eq
  | true, false => if first then .lt else .gt
  | false, true => if first then .gt else .lt
  | false, false => let o := cmpV a b; if desc then o.swap else o

/-- Two values in a term's order (plan-sql.js: `term`, its modes). -/
def cmpTerm (tm : Term) (a b : Value) : Ordering :=
  match tm.mode with
  | "plain" => cmpV a b
  | "term" =>
    if tm.blanks == "first" || tm.blanks == "last" then nullsAt (tm.blanks == "first") tm.desc a b
    else if isNumT tm.t then
      let a0 := if a.isNull then Value.int 0 else a
      let b0 := if b.isNull then Value.int 0 else b
      let o := if tm.desc then (cmpV a0 b0).swap else cmpV a0 b0
      if o != .eq then o
      else if a.isNull == b.isNull then .eq
      else if tm.desc then (if a.isNull then .gt else .lt)
      else (if a.isNull then .lt else .gt)
    else nullsAt (!tm.desc) tm.desc a b
  | _ => if tm.desc then (cmpV a b).swap else cmpV a b

def cmpKeys : List Term → List Value → List Value → Ordering
  | t :: ts, x :: xs, y :: ys =>
    (match cmpTerm t x y with
     | .eq => cmpKeys ts xs ys
     | o => o)
  | _, _, _ => .eq

-- --- the evaluator -----------------------------------------------------------------------------------

/-- GENERATESERIES's rows: whole numbers from `s` to `e` by `st`. -/
def seriesRows (col : Nat) (s e st : Value) : Except String (List Row) :=
  match s, e, st with
  | .int s, .int e, .int st =>
    if st == 0 then throw "UNMODELED: a series of step 0"
    else
      let n : Int := if st > 0 then (if e < s then 0 else (e - s) / st + 1) else (if e > s then 0 else (s - e) / (-st) + 1)
      if n > 10000 then throw "UNMODELED: a series of over 10,000 rows"
      else pure ((List.range n.toNat).map (fun i => [(col, Value.int (s + st * Int.ofNat i))]))
  | _, _, _ => throw "UNMODELED: a series of other than whole numbers"

structure Ctx where
  data : Json
  defs : Array (List Row)
  seed : String

def pair (w : Json) : Json × Json :=
  match w with
  | .arr a => (a.getD 0 .null, a.getD 1 .null)
  | _ => (.null, .null)

/-- A column of text holds a number of a row or a part as its text ({1, "a"} is "1", "a"). -/
def asType (t : String) (v : Value) : Value :=
  match t, v with
  | "string", .int _ => .str (text v)
  -- (fmtFloat's six places, their trailing zeros dropped: 2.5, not 2.500000.)
  | "string", .num _ =>
    let s := text v
    .str (if s.contains '.' then (s.dropRightWhile (· == '0')).dropRightWhile (· == '.') else s)
  | _, _ => v

def asTypes (ts : List String) (vs : List Value) : List Value :=
  (vs.zip (ts ++ List.replicate vs.length "")).map (fun (p : Value × String) => asType p.2 p.1)

mutual

partial def evalS (c : Ctx) (row : Row) (x : Json) : Value :=
  match jstr x "k" with
  | "lit" => valueOf (jstr x "t") (jget x "v")
  | "ref" => lookup row (jnat (jget x "c"))
  | "case" => evalCase c row (jarr x "w") (jget x "e")
  | "exists" =>
    (match evalR c row (jget x "rel") with
     | .ok rs => .bool (!rs.isEmpty)
     | .error e => .err e)
  | "pop" => evalPop c row x
  | "op" => evalDaxOp c row x
  | "fn" => evalDaxFn c row x
  | k => .err s!"UNMODELED: scalar {k}"

partial def evalCase (c : Ctx) (row : Row) (ws : List Json) (e : Json) : Value :=
  match ws with
  | [] => evalS c row e
  | w :: rest =>
    let (cnd, v) := pair w
    match evalS c row cnd with
    | .err m => .err m
    | b => if daxTruth b then evalS c row v else evalCase c row rest e

partial def evalPop (c : Ctx) (row : Row) (x : Json) : Value :=
  let op := jstr x "op"
  let args := jarr x "a"
  let t := jstr x "t"
  let nn := jbool x "nn"
  match op with
  | "true" => .bool true
  | "false" => .bool false
  | "defined" => evalS c row (args.getD (jnat (jget x "argc")) .null)
  | "coalesce" =>
    (match (args.map (evalS c row)).find? (fun v => !v.isNull) with
     | some v => v
     | none => .null)
  | _ =>
    let vs := args.map (evalS c row)
    let a := vs.getD 0 .null
    let b := vs.getD 1 .null
    match firstErr vs with
    | some e => e
    | none =>
      match op with
      | "and" => (vs.foldl (fun acc v => and3 acc (Tri.ofValue v)) .t).toValue
      | "or" => (vs.foldl (fun acc v => or3 acc (Tri.ofValue v)) .f).toValue
      | "not" => (not3 (Tri.ofValue a)).toValue
      | "eq" => (eqV a b).toValue
      | "ne" => (not3 (eqV a b)).toValue
      | "key" => .bool (keyV a b)
      | "lt" | "le" | "gt" | "ge" => if a.isNull || b.isNull then .null else .bool (cmpOp op (cmpV a b))
      | "isnull" => .bool a.isNull
      | "notnull" => .bool (!a.isNull)
      | "in" =>
        if a.isNull then .null
        else if (vs.drop 1).any (fun v => (eqV a v).isT) then .bool true
        else if (vs.drop 1).any Value.isNull then .null
        else .bool false
      | "add" | "sub" | "mul" | "div" =>
        if a.isNull || b.isNull then .null
        else (arith op a b).getD (standIn c.seed ("pop:" ++ op) t true nn vs)
      | "neg" =>
        (match a with
         | .null => .null
         | .int i => .int (-i)
         | .num f => .num (-f)
         | _ => standIn c.seed "pop:neg" t true nn vs)
      | "nullif" => if a.isNull then .null else if (eqV a b).isT then .null else a
      | "cast" => castV (jstr x "to") a
      | "concat" => if a.isNull || b.isNull then .null else .str (text a ++ text b)
      | "call" =>
        let name := jstr x "name"
        if name == "error" then .err ("DAX: " ++ text a)
        else (callKnown name vs).getD (standIn c.seed ("call:" ++ name) t (jbool x "strict") nn vs)
      | _ => standIn c.seed ("pop:" ++ op) t false nn vs

partial def evalDaxOp (c : Ctx) (row : Row) (x : Json) : Value :=
  let op := jstr x "op"
  let vs := (jarr x "a").map (evalS c row)
  let a := vs.getD 0 .null
  let b := vs.getD 1 .null
  match firstErr vs with
  | some e => e
  | none =>
    match op with
    | "eqs" => .bool (keyV a b)
    | "and" => .bool (daxTruth a && daxTruth b)
    | "or" => .bool (daxTruth a || daxTruth b)
    | "not" => .bool (!(daxTruth a))
    | "eq" | "ne" | "lt" | "le" | "gt" | "ge" =>
      let a' := if a.isNull then daxDefault b else a
      let b' := if b.isNull then daxDefault a else b
      .bool (cmpOp op (cmpV a' b'))
    | _ => standIn c.seed ("op:" ++ op) (jstr x "t") false (jbool x "nn") vs

partial def evalDaxFn (c : Ctx) (row : Row) (x : Json) : Value :=
  let name := jstr x "name"
  let vs := (jarr x "a").map (evalS c row)
  match name with
  | "isblank" =>
    (match firstErr vs with
     | some e => e
     | none => .bool (vs.getD 0 .null).isNull)
  | "coalesce" =>
    (match vs.find? (fun v => !v.isNull) with
     | some v => v
     | none => .null)
  | _ => standIn c.seed ("fn:" ++ name) (jstr x "t") (jbool x "strict") (jbool x "nn") vs

/-- An aggregate over a group's rows. DAX's are as `standard` defines them (plainAggregates); one
it leaves to the engine (a percentile, MEDIAN) is uninterpreted, a function of the values that are
not blank (DAX's aggregates skip blanks). -/
partial def evalAgg (c : Ctx) (env : Row) (a : Json) (rows : List Row) : Value :=
  let fn := jstr a "fn"
  let arg := jget a "arg"
  let xs := if jnull arg then [] else rows.map (fun r => evalS c (r ++ env) arg)
  let ifNone := jget a "none"
  if rows.isEmpty && !jnull ifNone then valueOf (jstr ifNone "t") (jget ifNone "v") else
  match firstErr xs with
  | some e => e
  | none =>
    let nn := xs.filter (fun v => !v.isNull)
    match fn with
    | "count_star" => .int rows.length
    | "count_values" => .int nn.length
    | "count_distinct" => .int (dedupVals nn).length
    | "sum" => sumVals nn
    | "avg" =>
      (match sumVals nn with
       | .null => .null
       | s => (arith "div" s (.int nn.length)).getD (.err "UNMODELED: an average of no number"))
    | "min" => minVals nn .lt
    | "max" => minVals nn .gt
    | "single" => if rows.length > 1 then .err "DAX: a table of many rows where one value is expected" else minVals nn .lt
    | "onlyone" => if rows.length == 1 then minVals nn .lt else .null
    | "count0" => .int nn.length
    | "count" => nonZero nn.length
    | "countrows" => nonZero rows.length
    | "ordered_sum" => sumVals nn
    | "countblank" => nonZero (xs.filter (fun v => v.isNull || (match v with | .str "" => true | _ => false))).length
    | "dcount0" | "dcountnb" | "dcount" | "hasone" =>
      if jstr arg "k" == "fn" && jstr arg "name" == "row" then
        standIn c.seed ("agg:" ++ fn) (jstr a "t") false false [.str (",".intercalate (sortBy (fun p q => decide (p < q)) (xs.map canon)))]
      else
        let d := (dedupVals nn).length
        let b := if xs.any Value.isNull then 1 else 0
        (match fn with
         | "dcount0" => .int d
         | "dcountnb" => nonZero d
         | "dcount" => .int (d + b)
         | _ => .bool (d + b == 1))
    | "string_agg" | "concat" =>
      let terms := (jarr a "order").map termOf
      let keyed : List (List Value × Value) := (rows.zip xs).map (fun (rv : Row × Value) => (terms.map (fun (tm : Term) => evalS c (rv.1 ++ env) tm.e), rv.2))
      let sorted := sortBy (fun p q => match cmpKeys terms p.1 q.1 with
        | .lt => true
        | .gt => false
        | .eq => cmpV p.2 q.2 == .lt) keyed
      let delim := if jnull (jget a "delim") then "" else text (evalS c env (jget a "delim"))
      let parts := (sorted.filter (fun p => !p.2.isNull)).map (fun p => text p.2)
      if parts.isEmpty then .null else .str (delim.intercalate parts)
    | _ =>
      let sorted := sortBy (fun p q => decide (p < q)) (nn.map canon)
      standIn c.seed ("agg:" ++ fn) (jstr a "t") false false [.str (",".intercalate sorted)]

/-- A window function's value at each row of its partition `ps` (row `i` of the input). -/
partial def evalWin (c : Ctx) (env : Row) (f : Json) (ps : List (Nat × Row)) (i : Nat) (row : Row) : Except String Value := do
  let fn := jstr f "fn"
  let terms := (jarr f "order").map termOf
  let keyOf := fun (r : Row) => terms.map (fun tm => evalS c (r ++ env) tm.e)
  let k := keyOf row
  let before := ps.filter (fun (_, r) => cmpKeys terms (keyOf r) k == .lt)
  let peers := ps.filter (fun (_, r) => cmpKeys terms (keyOf r) k == .eq)
  let upTo := before ++ peers
  match fn with
  | "row_number" =>
    if peers.any (fun (_, r) => !listExact (vals r) (vals row)) then
      throw "NONDET: ROW_NUMBER among ties"
    pure (.int (before.length + (peers.filter (fun (j, _) => j < i)).length + 1))
  | "rank" => pure (.int (before.length + 1))
  | "dense_rank" =>
    let ks := dedupVals ((before.map (fun (_, r) => keyOf r)).map (fun kv => Value.str (",".intercalate (kv.map canon))))
    pure (.int (ks.length + 1))
  | "count" => pure (.int (if terms.isEmpty then ps.length else upTo.length))
  | "sum" =>
    let rs := if terms.isEmpty then ps else upTo
    let a := (jarr f "a").getD 0 .null
    let xs := rs.map (fun (_, r) => evalS c (r ++ env) a)
    (match firstErr xs with
     | some e => pure e
     | none => pure (sumVals (xs.filter (fun v => !v.isNull))))
  | _ => throw s!"UNMODELED: window function {fn}"

partial def evalR (c : Ctx) (env : Row) (r : Json) : Except String (List Row) := do
  let cols := (jarr r "cols").map jnat
  match jstr r "k" with
  | "scan" =>
    let tab := jget c.data (jstr r "table")
    if jnull tab then throw s!"UNMODELED: no rows for table {jstr r "table"}"
    let tcols := (jarr tab "cols").map (fun j => match j with | .str s => s | _ => "")
    let srcs := (jarr r "src").map (fun j => match j with | .str s => s | _ => "")
    let idx ← srcs.mapM (fun s => (match idxOf tcols s with
      | some i => pure i
      | none => throw s!"UNMODELED: no column {s} in {jstr r "table"}" : Except String Nat))
    pure ((jarr tab "rows").map (fun row =>
      let vs := elems row
      cols.zip (idx.map (fun i => valueOf "" (vs.getD i .null)))))
  | "values" =>
    let ts := (jarr r "types").map (fun j => match j with | .str s => s | _ => "")
    pure ((jarr r "rows").map (fun row => cols.zip (asTypes ts ((elems row).map (evalS c env)))))
  | "select" =>
    let src ← evalR c env (jget r "src")
    let pred := jget r "pred"
    let p := fun (row : Row) => evalS c (row ++ env) pred
    (match src.findSome? (fun row => match p row with | .err m => some m | _ => none) with
     | some m => throw m
     | none => pure (selectT (fun row => Tri.ofValue (p row)) src))
  | "project" =>
    let src ← evalR c env (jget r "src")
    let items := jarr r "items"
    pure (projectRows (fun row => items.map (fun i => (jnat (jget i "c"), evalS c (row ++ env) (jget i "e")))) src)
  | "distinct" =>
    let src ← evalR c env (jget r "src")
    pure (dedupRows src)
  | "aggregate" =>
    let src ← evalR c env (jget r "src")
    let keys := jarr r "keys"
    let aggs := jarr r "aggs"
    let keyOf := fun (row : Row) => keys.map (fun k => evalS c (row ++ env) (jget k "e"))
    let groups := if keys.isEmpty then [([], src)] else groupBy keyOf src
    pure (groups.map (fun (kv, rows) => cols.zip (kv ++ aggs.map (fun a => evalAgg c env a rows))))
  | "join" =>
    let l ← evalR c env (jget r "left")
    let rt ← evalR c env (jget r "right")
    let rightCols := (jarr (jget r "right") "cols").map jnat
    let on := jget r "on"
    let p := fun (z : Row) => if jnull on then Tri.t else Tri.ofValue (evalS c (z ++ env) on)
    if !jnull on then
      (match (crossJoin l rt).findSome? (fun z => match evalS c (z ++ env) on with | .err m => some m | _ => none) with
       | some m => throw m
       | none => pure ())
    (match jstr r "kind" with
     | "cross" => pure (crossJoin l rt)
     | "left" => pure (leftJoin (rightCols.map (fun i => (i, Value.null))) p l rt)
     | _ => pure (innerJoin p l rt))
  | "apply" =>
    let l ← evalR c env (jget r "left")
    let right := jget r "right"
    let rightCols := (jarr right "cols").map jnat
    let pairs ← l.mapM (fun x => do
      let rs ← evalR c (x ++ env) right
      pure (x, rs))
    let f := fun (x : Row) => (match pairs.find? (fun p => listExact (vals p.1) (vals x)) with
      | some p => p.2
      | none => [])
    if jbool r "outer" then pure (applyOuter (rightCols.map (fun i => (i, Value.null))) f l)
    else pure (applyRows f l)
  | "union" =>
    let srcs := jarr r "srcs"
    let picks := (jarr r "picks").map (fun p => (elems p).map jnat)
    let parts ← (srcs.zip picks).mapM (fun (s, pk) => do
      let rows ← evalR c env s
      pure (rows.map (fun row => cols.zip (pk.map (lookup row)))))
    let ts := (jarr r "types").map (fun j => match j with | .str s => s | _ => "")
    pure (parts.flatten.map (fun row => (row.map Prod.fst).zip (asTypes ts (row.map Prod.snd))))
  | "window" =>
    let src ← evalR c env (jget r "src")
    let parts := jarr r "part"
    let fns := jarr r "fns"
    let partOf := fun (row : Row) => parts.map (fun p => evalS c (row ++ env) p)
    let indexed := withIdx src
    indexed.mapM (fun (i, row) => do
      let k := partOf row
      let ps := indexed.filter (fun (_, r) => listSame (partOf r) k)
      let vs ← fns.mapM (fun f => evalWin c env f ps i row)
      pure (row ++ (fns.map (fun f => jnat (jget f "c"))).zip vs))
  | "series" =>
    let base ← if jnull (jget r "src") then pure [[]] else evalR c env (jget r "src")
    if base.length > 1 then throw "UNMODELED: a series over many rows"
    (match base with
     | b :: _ => seriesRows (cols.getD 0 0) (evalS c (b ++ env) (jget r "start"))
         (evalS c (b ++ env) (jget r "end")) (evalS c (b ++ env) (jget r "step"))
     | [] => pure [])
  | "shared" =>
    let i := jnat (jget r "def")
    let picks := (jarr r "picks").map jnat
    (match c.defs[i]? with
     | some rows => pure (rows.map (fun row => cols.zip (picks.map (lookup row))))
     | none => throw s!"UNMODELED: definition {i} read before it is made")
  | k => throw s!"UNMODELED: relation {k}"

end

/-- A plan's answer: its rows (each value as `canon` writes it), with their sort keys when it is
ordered; or the error it fails with. -/
def runPlan (data : Json) (seed : String) (out : Json) : Except String Json := do
  let mut defs : Array (List Row) := #[]
  for d in jarr out "defs" do
    let rs ← evalR { data, defs, seed } [] d
    defs := defs.push rs
  let c : Ctx := { data, defs, seed }
  let rows ← evalR c [] (jget out "src")
  let items := jarr out "items"
  let terms := (jarr out "order").map termOf
  let keyed : List (List Value × List Value) := rows.map (fun (row : Row) => (terms.map (fun (tm : Term) => evalS c row tm.e), items.map (fun (i : Json) => evalS c row (jget i "e"))))
  match (keyed.findSome? (fun (kv : List Value × List Value) => firstErr (kv.1 ++ kv.2)) : Option Value) with
  | some (Value.err m) => throw m
  | _ => pure ()
  let sorted := if terms.isEmpty then keyed else sortBy (fun p q => cmpKeys terms p.1 q.1 == .lt) keyed
  let lim := jget out "limit"
  let off := if jnull lim then 0 else jnat (jget lim "offset")
  let n? : Option Nat := if jnull lim || jnull (jget lim "n") then none else some (jnat (jget lim "n"))
  let tied := fun (i : Nat) =>
    match sorted[i - 1]?, sorted[i]? with
    | some p, some q => cmpKeys terms p.1 q.1 == .eq && !listExact p.2 q.2
    | _, _ => false
  if off > 0 && tied off then throw "NONDET: an offset inside ties"
  let kept := match n? with
    | some n => (sorted.drop off).take n
    | none => sorted.drop off
  if let some n := n? then
    if tied (off + n) then throw "NONDET: a limit inside ties"
  let str := fun (vs : List Value) => Json.arr (vs.map (fun v => Json.str (canon v))).toArray
  pure (Json.mkObj [
    ("rows", Json.arr (kept.map (fun p => str p.2)).toArray),
    ("keys", Json.arr (kept.map (fun p => str p.1)).toArray),
    ("ordered", Json.bool !terms.isEmpty)])

end Formal
