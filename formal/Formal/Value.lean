/-
The plan's values (src/plan.js): SQL's NULL, booleans, numbers, text, and DAX's error as a value
(a value that holds it fails the query only where it is read). A date and time is its text,
'YYYY-MM-DD HH:MM:SS', which sorts as the date does.

Text compares as Power BI compares it: the case of an ASCII letter aside, in comparisons,
grouping and DISTINCT (a group's first spelling kept). Text's order is by code point after that:
Power BI's (ICU) order is not modeled, so an answer ordered by text is compared with DuckDB's as
rows in any order.
-/
namespace Formal

inductive Value where
  | null
  | bool (b : Bool)
  | int (i : Int)
  | num (f : Float)
  | str (s : String)
  | err (m : String)
  deriving Inhabited

namespace Value

def isNull : Value → Bool
  | .null => true
  | _ => false

def isErr : Value → Bool
  | .err _ => true
  | _ => false

def toFloat? : Value → Option Float
  | .int i => some (Float.ofInt i)
  | .num f => some f
  | _ => none

end Value

/-- SQL's three truth values. -/
inductive Tri where
  | t
  | f
  | u
  deriving DecidableEq, Repr, Inhabited

namespace Tri

def isT : Tri → Bool
  | .t => true
  | _ => false

def ofValue : Value → Tri
  | .bool true => .t
  | .bool false => .f
  | _ => .u

def toValue : Tri → Value
  | .t => .bool true
  | .f => .bool false
  | .u => .null

end Tri

def and3 : Tri → Tri → Tri
  | .f, _ => .f
  | _, .f => .f
  | .t, .t => .t
  | _, _ => .u

def or3 : Tri → Tri → Tri
  | .t, _ => .t
  | _, .t => .t
  | .f, .f => .f
  | _, _ => .u

def not3 : Tri → Tri
  | .t => .f
  | .f => .t
  | .u => .u

def upper (s : String) : String := s.map Char.toUpper

/-- Two values that are not NULL equal: numbers as numbers, text whatever the case of an ASCII
letter. -/
def veq : Value → Value → Bool
  | .bool a, .bool b => a == b
  | .int a, .int b => a == b
  | .str a, .str b => upper a == upper b
  | a, b =>
    match a.toFloat?, b.toFloat? with
    | some x, some y => x == y
    | _, _ => false

/-- `=`: NULL matches nothing (unknown). -/
def eqV (a b : Value) : Tri :=
  if a.isNull || b.isNull then .u else if veq a b then .t else .f

/-- `≡` (a join's key, IS NOT DISTINCT FROM): a NULL matches a NULL. -/
def keyV (a b : Value) : Bool :=
  if a.isNull && b.isNull then true else if a.isNull || b.isNull then false else veq a b

/-- The same value, as grouping and DISTINCT have it: text whatever the case of an ASCII letter
(DESIGN.md, Text: text a query makes folds; a model column holds one spelling of a text). -/
def vsame : Value → Value → Bool
  | .null, .null => true
  | .bool a, .bool b => a == b
  | .int a, .int b => a == b
  | .str a, .str b => upper a == upper b
  | .err a, .err b => a == b
  | a, b =>
    match a.toFloat?, b.toFloat? with
    | some x, some y => x == y
    | _, _ => false

def listSame : List Value → List Value → Bool
  | [], [] => true
  | a :: as, b :: bs => vsame a b && listSame as bs
  | _, _ => false

/-- The same value, text as it is (two rows the same, letter for letter). -/
def vexact : Value → Value → Bool
  | .str a, .str b => a == b
  | a, b => vsame a b

def listExact : List Value → List Value → Bool
  | [], [] => true
  | a :: as, b :: bs => vexact a b && listExact as bs
  | _, _ => false

def kind : Value → Nat
  | .null => 0
  | .bool _ => 1
  | .int _ => 2
  | .num _ => 2
  | .str _ => 3
  | .err _ => 4

/-- An order over every value: NULL first, numbers as numbers, text whatever the case of an ASCII
letter. -/
def cmpV (a b : Value) : Ordering :=
  match a, b with
  | .null, .null => .eq
  | .null, _ => .lt
  | _, .null => .gt
  | .bool x, .bool y => if x == y then .eq else if x then .gt else .lt
  | .int x, .int y => compare x y
  | .str x, .str y => compare (upper x) (upper y)
  | _, _ =>
    match a.toFloat?, b.toFloat? with
    | some x, some y => if x < y then .lt else if y < x then .gt else .eq
    | _, _ => compare (kind a) (kind b)

def floatToInt (f : Float) : Int :=
  if f >= 0 then Int.ofNat f.toUInt64.toNat else -(Int.ofNat (-f).toUInt64.toNat)

/-- A number as text, to six decimals (sums added in another order agree), a whole number as one. -/
def fmtFloat (f : Float) : String :=
  if f.isNaN then "NaN"
  else if f.isInf then (if f > 0 then "Infinity" else "-Infinity")
  else
    let r := Float.round (f * 1000000.0) / 1000000.0
    if r == Float.floor r && Float.abs r < 1000000000000000.0 then toString (floatToInt r)
    else toString r

/-- A value as the answers hold it. -/
def canon : Value → String
  | .null => "null"
  | .bool b => toString b
  | .int i => toString i
  | .num f => fmtFloat f
  | .str s => "'" ++ s ++ "'"
  | .err _ => "#error"

/-- A value's text, as CONCATENATEX joins it. -/
def text : Value → String
  | .str s => s
  | v => canon v

end Formal
