from datetime import datetime

_PRIMES = [
    2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71,
    73, 79, 83, 89, 97, 101
]

def clean_text(s: str) -> str:
    # Canonical form: uppercase letters only, spaces/punct removed
    return "".join(ch for ch in s.upper() if "A" <= ch <= "Z")

def english_ordinal_value(s: str) -> int:
    total = 0
    for ch in s:
        if "A" <= ch <= "Z":
            total += (ord(ch) - 64)
    return total

def english_reduction_value(s: str) -> int:
    # Standard Reduction: A=1..I=9, J=1..R=9, S=1..Z=8
    # Formula: (ordinal - 1) % 9 + 1
    total = 0
    for ch in s:
        if "A" <= ch <= "Z":
            val = ord(ch) - 64
            total += (val - 1) % 9 + 1
    return total

def english_extended_value(s: str) -> int:
    # A..I = 1..9
    # J..R = 10..90 (steps of 10)
    # S..Z = 100..800 (steps of 100)
    total = 0
    for ch in s:
        if not ("A" <= ch <= "Z"):
            continue
        code = ord(ch) - 64  # 1..26
        if code <= 9:
            total += code
        elif code <= 18:
            total += (code - 9) * 10
        else:
            total += (code - 18) * 100
    return total

def reverse_english_extended_value(s: str) -> int:
    # Based on Reverse Ordinal (Z=1..A=26)
    # 1..9 -> 1..9
    # 10..18 -> 10..90
    # 19..26 -> 100..800
    total = 0
    for ch in s:
        if not ("A" <= ch <= "Z"):
            continue
        # Reverse ordinal: Z->1, A->26
        rev_code = 27 - (ord(ch) - 64)
        if rev_code <= 9:
            total += rev_code
        elif rev_code <= 18:
            total += (rev_code - 9) * 10
        else:
            total += (rev_code - 18) * 100
    return total

def reverse_ordinal_value(s: str) -> int:
    total = 0
    for ch in s:
        if "A" <= ch <= "Z":
            total += (27 - (ord(ch) - 64))
    return total

def reverse_reduction_value(s: str) -> int:
    # Reverse Ordinal -> reduced
    total = 0
    for ch in s:
        if not ("A" <= ch <= "Z"):
            continue
        val = 27 - (ord(ch) - 64)
        total += (val - 1) % 9 + 1
    return total

def primes_value(s: str) -> int:
    total = 0
    for ch in s:
        if "A" <= ch <= "Z":
            idx = ord(ch) - 65
            if 0 <= idx < 26:
                total += _PRIMES[idx]
    return total

def english_septenary_value(s: str) -> int:
    # 1-7-1 pattern (A=1, B=2... G=7, H=6, I=5... M=1)
    total = 0
    for ch in s:
        if "A" <= ch <= "Z":
            val = ord(ch) - 64
            mod13 = (val - 1) % 13 + 1
            if mod13 <= 7:
                total += mod13
            else:
                total += (14 - mod13)
    return total

CIPHER_MAP_DB = {
    "ordinal": "value",
    "extended": "val_extended",
    "reverse_extended": "val_reverse_extended",
    "reverse_ordinal": "val_reverse_ordinal",
    "reverse_reduction": "val_reverse_reduction",
    "primes": "val_primes",
    "reduction": "val_reduction",
    "septenary": "val_septenary"
}

def calculate_all_ciphers(text: str) -> dict:
    cleaned = clean_text(text)
    if not cleaned:
        return {}
    return {
        "text": text,
        "cleaned": cleaned,
        "value": english_ordinal_value(cleaned),
        "val_extended": english_extended_value(cleaned),
        "val_reverse_extended": reverse_english_extended_value(cleaned),
        "val_reverse_ordinal": reverse_ordinal_value(cleaned),
        "val_reverse_reduction": reverse_reduction_value(cleaned),
        "val_primes": primes_value(cleaned),
        "val_reduction": english_reduction_value(cleaned),
        "val_septenary": english_septenary_value(cleaned)
    }
