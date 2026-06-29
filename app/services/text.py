import nltk
from nltk.tokenize import word_tokenize
from nltk import pos_tag
from nltk.stem import WordNetLemmatizer
from app.services.gematria import calculate_all_ciphers

# Ensure resources
try:
    nltk.data.find('tokenizers/punkt')
    nltk.data.find('taggers/averaged_perceptron_tagger')
    nltk.data.find('corpora/wordnet')
except LookupError:
    nltk.download('punkt', quiet=True)
    nltk.download('averaged_perceptron_tagger', quiet=True)
    nltk.download('wordnet', quiet=True)

lemmatizer = WordNetLemmatizer()

def get_simple_pos(tag):
    if tag.startswith('J'):
        return 'ADJ'
    elif tag.startswith('V'):
        return 'VERB'
    elif tag.startswith('N'):
        return 'NOUN'
    elif tag.startswith('RB') or tag == 'WRB':
        return 'ADV'
    elif tag.startswith('PR') or tag.startswith('WP'):
        return 'PRON'
    elif tag in ('IN', 'CC'):
        return 'PREP'
    elif tag == 'UH':
        return 'INTJ'
    else:
        return 'OTHER'

def get_tense(tag):
    if tag == 'VBD': return 'PAST'
    if tag == 'VBG': return 'PRESENT_PARTICIPLE'
    if tag == 'VBN': return 'PAST_PARTICIPLE'
    if tag in ['VBP', 'VBZ']: return 'PRESENT'
    if tag == 'VB': return 'BASE'
    return 'N/A'

def analyze_text(text):
    """
    Analyzes text and returns a list of tokens with POS tags, lemmas, and Gematria.
    """
    if not text: return []
    
    tokens = word_tokenize(text)
    tagged = pos_tag(tokens)
    
    results = []
    for word, tag in tagged:
        if not any(c.isalnum() for c in word):
            results.append({
                "text": word,
                "type": "separator"
            })
            continue
            
        lemma = lemmatizer.lemmatize(word)
        gem = calculate_all_ciphers(word)
        
        results.append({
            "text": word,
            "type": "word",
            "pos": get_simple_pos(tag),
            "pos_full": tag,
            "tense": get_tense(tag),
            "lemma": lemma,
            "gematria": gem
        })
        
    return results
