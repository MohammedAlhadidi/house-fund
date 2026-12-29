# يبني خطًا صغيرًا فيه رمز الريال العماني فقط، من ملف SVG الرسمي للبنك المركزي العماني (cbo.gov.om/ar/omrsymbol)
import re, sys
from fontTools.svgLib.path import parse_path
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.fontBuilder import FontBuilder
from fontTools.ttLib import TTFont
import glob
svg=open(sys.argv[1]).read(); P=[d for d in re.findall(r'class="st0" d="([^"]+)"',svg) if len(d)>200]
plex=TTFont(glob.glob('app/node_modules/@fontsource/ibm-plex-sans-arabic/files/*latin-400-normal.woff2')[0]); up=plex['head'].unitsPerEm; h=plex['hhea']; S=1000/up
gs=plex.getGlyphSet(); b=BoundsPen(gs); gs[plex.getBestCmap()[ord('1')]].draw(b); H=b.bounds[3]*S; print('digit height',H,len(P))
for name,w,d in (('Light',300,P[1]),('Medium',400,P[0]),('Bold',700,P[2])):
    d=d.split('ZM1331')[0]+('' if d.rstrip().endswith('Z') and 'ZM1331' not in d else 'Z')
    r=RecordingPen(); parse_path(d,r); b=BoundsPen(None); r.replay(b); x0,y0,x1,y1=b.bounds; k=H/(y1-y0); W=round((x1-x0)*k)
    pen=TTGlyphPen(None); r.replay(TransformPen(Cu2QuPen(pen,0.5,reverse_direction=True),(k,0,0,-k,20-x0*k,y1*k))); g=pen.glyph()
    fb=FontBuilder(1000,isTTF=True); fb.setupGlyphOrder(['.notdef','rial']); fb.setupCharacterMap({0x20C4:'rial'}); fb.setupGlyf({'.notdef':TTGlyphPen(None).glyph(),'rial':g})
    fb.setupHorizontalMetrics({'.notdef':(500,0),'rial':(W+40,20)}); a,de=round(h.ascent*S),round(h.descent*S); fb.setupHorizontalHeader(ascent=a,descent=de); fb.setupNameTable({'familyName':'Omani Rial','styleName':name}); fb.setupOS2(sTypoAscender=a,sTypoDescender=de,usWinAscent=a,usWinDescent=-de,usWeightClass=w); fb.setupPost()
    if name=='Light': continue
    fb.font.flavor='woff2'; f=f'app/src/assets/rial-{w}.woff2'; fb.save(f); print(f,W)
