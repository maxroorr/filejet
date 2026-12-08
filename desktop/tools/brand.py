# FILEJET text logo — every letter is custom-drawn geometry (no font), so it is ownable.
# Signature: both E's have no spine (three bars = speed lines), the J is the brand-teal "jet" letter.
INK='#0B1530'; JET='#1F6FFF'; JET_LIGHT='#5CC8FF'; WHITE='#FFFFFF'
S=22          # stroke
H=100         # cap height
def rect(x,y,w,h): return f'M{x} {y}h{w}v{h}h{-w}z'
def poly(*pts): return 'M'+'L'.join(f'{px} {py}' for px,py in pts)+'Z'
K=14   # forward cut on bar ends (aerospace / delta-wing angle)
C=9    # clipped stem corner
def stem(x, top=True, bot=False):
    pts=[(x+C if top else x,0),(x+S,0),(x+S,H),(x if not bot else x,H)]
    if top: pts=[(x,C)]+pts
    return poly(*pts) if top else rect(x,0,S,H)
def bar(x,y,w):   # horizontal bar whose right end is cut forward like a swept wing
    return poly((x,y),(x+w,y),(x+w-K,y+S),(x,y+S))
def F(x): return stem(x)+bar(x,0,72)+bar(x,39,58)
def I(x): return poly((x,C),(x+C,0),(x+S,0),(x+S,H-C),(x+S-C,H),(x,H))
def L(x): return stem(x)+bar(x,H-S,68)
def E(x): return stem(x)+bar(x,0,72)+bar(x,39,58)+bar(x,H-S,72)
def J(x):
    # fighter jet seen from above: long sharp nose + canopy, canards, delta wings; the J hook is its afterburner trail
    c=x+44
    body=(f'M{c} -14L{x+55} 18V64A36 36 0 0 1 {x+19} 100H{x}V78H{x+19}A14 14 0 0 0 {x+33} 64V18Z')
    canopy=f'M{c} 0L{c+4.5} 8L{c+4} 20L{c-4} 20L{c-4.5} 8Z'
    canards=f'M{x+33} 16L{x+21} 30L{x+33} 27Z'+f'M{x+55} 16L{x+67} 30L{x+55} 27Z'
    wings=f'M{x+33} 30L{x+1} 60V67L{x+33} 57Z'+f'M{x+55} 30L{x+87} 60V67L{x+55} 57Z'
    return body+canopy+canards+wings
def T(x): return poly((x+K,0),(x+80,0),(x+80-K,S),(x,S))+rect(x+29,0,S,H)
GAP=15
def wordmark(ink, accent):
    x=0; parts=[]; acc=[]
    for ch,w,fn in [('F',72,F),('I',S,I),('L',68,L),('E',72,E),('J',86,J),('E',72,E),('T',80,T)]:
        (acc if ch=='J' else parts).append(fn(x)); x+=w+GAP
    W=x-GAP
    return W, f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -16 {W} {H+16}"><path fill="{ink}" d="{"".join(parts)}"/><path fill="{accent}" fill-rule="evenodd" d="{"".join(acc)}"/></svg>'
def mark_paths():
    # icon monogram: F + jet J
    return F(0), J(84), 172
def icon_svg(bg=INK, bars=WHITE, j=JET_LIGHT, size=1024):
    e,jp,w=mark_paths(); sc=0.58*size/w; tx=(size-w*sc)/2; ty=(size-(H+14)*sc)/2+14*sc
    r=size*0.225
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1A2B5C"/><stop offset="1" stop-color="{bg}"/></linearGradient></defs>
<rect x="{size*0.06}" y="{size*0.06}" width="{size*0.88}" height="{size*0.88}" rx="{r}" fill="url(#g)"/>
<linearGradient id="jg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FD8FF"/><stop offset="1" stop-color="#2F86FF"/></linearGradient><g transform="translate({tx} {ty}) scale({sc})"><path fill="{bars}" d="{e}"/><path fill="url(#jg)" fill-rule="evenodd" d="{jp}"/></g></svg>'''
def glyph_svg(bars=INK, j=JET):
    e,jp,w=mark_paths()
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -16 {w} {H+16}"><path fill="{bars}" d="{e}"/><path fill="{j}" fill-rule="evenodd" d="{jp}"/></svg>'
if __name__=='__main__':
    import json,sys
    out='/home/claude/beamora/ui/'
    W,s=wordmark(INK,JET); open(out+'wordmark.svg','w').write(s)
    W,s=wordmark(WHITE,JET_LIGHT); open(out+'wordmark-white.svg','w').write(s)
    open(out+'glyph.svg','w').write(glyph_svg())
    open(out+'glyph-white.svg','w').write(glyph_svg(WHITE,JET_LIGHT))
    open(out+'icon.svg','w').write(icon_svg())
    e,jp,w=mark_paths(); json.dump({'E':e,'J':jp,'w':w},open('/tmp/bt/glyph.json','w'))
    print('wordmark width',W)
