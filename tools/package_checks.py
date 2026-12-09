"""Release-content checks shared by packaging and QA."""
import re
FORBIDDEN=('gov.tw','民国','113年','行政院','内政部','主计','卫生福利部')

def forbidden_hits(payload):
    text=payload.decode('utf-8',errors='replace')
    # Minifiers may encode Chinese literals; inspect both literal and escaped forms.
    decoded=re.sub(r'\\u([0-9a-fA-F]{4})',lambda m:chr(int(m.group(1),16)),text)
    return [term for term in FORBIDDEN if term.lower() in text.lower() or term.lower() in decoded.lower()]

def require_clean(payload,name):
    hits=forbidden_hits(payload)
    if hits:raise ValueError('Release content check failed: '+str(name)+' contains '+', '.join(hits))
