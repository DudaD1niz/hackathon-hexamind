import random

ADJECTIVES = [
    "Atenta", "Segura", "Esperta", "Corajosa", "Ligada", "Observadora", "Cuidadosa",
]

ANIMALS = [
    "Capivara", "Coruja", "Raposa", "Arara", "Gata", "Borboleta", "Abelha", "Lontra", "Ovelha", "Tartaruga", "Hiena",
]

def generate_anonymous_username() -> str:
    animal = random.choice(ANIMALS)
    adj = random.choice(ADJECTIVES)
    num = random.randint(10, 99)
    return f"{animal}{adj}{num}"