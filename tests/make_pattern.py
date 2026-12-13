from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import textwrap, sys
pdfmetrics.registerFont(TTFont('Sans','/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('SansB','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
W,H=A4; M=56
c=canvas.Canvas(sys.argv[1],pagesize=A4)
c.setTitle('Classic Granny Square - Loopkeeper sample pattern'); c.setAuthor('Ravenmoor Labs')
y=H-M
ACC=(0.94,0.35,0.24)
def t(txt,size=11,font='Sans',gap=6,color=(0.1,0.1,0.12),width=88):
    global y
    for line in textwrap.wrap(txt,width) or ['']:
        if y<M+20: c.showPage(); y=H-M
        c.setFillColorRGB(*color); c.setFont(font,size); c.drawString(M,y,line); y-=size+gap
def gap(n=8):
    global y; y-=n
def head(s): gap(6); t(s,10,'SansB',color=ACC)
t('LOOPKEEPER SAMPLE PATTERN',9,'SansB',color=ACC); gap(18)
t('Classic Granny Square',26,'SansB',gap=12)
t('A 15 cm (6 in) square worked in rounds. Make 24 and join them for a lap blanket.',12,color=(0.35,0.35,0.4))
head('MATERIALS')
for s in ['Worsted (aran) weight acrylic in 4 colours: A, B, C and D','5 mm (H-8) crochet hook','Tapestry needle and scissors']: t('•  '+s)
head('GAUGE'); t('Rounds 1–4 measure 9 cm (3.5 in) across. Gauge is not critical for this project.')
head('ABBREVIATIONS (US TERMS)')
for s in ['ch – chain','sl st – slip stitch','dc – double crochet','sp – space','rnd – round','cluster – 3 dc worked into the same space']: t('•  '+s)
head('NOTES')
t('Ch 3 at the start of each round counts as the first dc. Change colour at the start of rounds 3, 5 and 7, joining the new colour in any corner space.')
head('PATTERN'); gap(2)
rounds=[
 ('Rnd 1','With A, ch 4 and join with sl st to form a ring. Ch 3, 2 dc into ring, ch 2, [3 dc into ring, ch 2] 3 times. Join with sl st to top of ch 3. (4 clusters)'),
 ('Rnd 2','Sl st across to the first ch-2 sp. Ch 3, (2 dc, ch 2, 3 dc) in same sp. Ch 1, *(3 dc, ch 2, 3 dc) in next ch-2 sp, ch 1; repeat from * twice more. Join. (8 clusters)'),
 ('Rnd 3','Join B in any corner sp. Ch 3, (2 dc, ch 2, 3 dc) in same sp. *Ch 1, 3 dc in next ch-1 sp, ch 1, (3 dc, ch 2, 3 dc) in corner sp; repeat from * twice more, ch 1, 3 dc in last ch-1 sp, ch 1. Join. (12 clusters)'),
 ('Rnd 4','Continue with B. Work as round 3, placing 3 dc in every ch-1 sp along each side. (16 clusters)'),
 ('Rnd 5','Join C. Work as round 4. (20 clusters)'),
 ('Rnd 6','Continue with C. Work as round 4. (24 clusters)'),
 ('Rnd 7','Join D. Work as round 4. (28 clusters)'),
 ('Rnd 8','Continue with D. Work as round 4. (32 clusters) Fasten off and weave in ends.'),
]
for r,txt in rounds:
    t(r,12,'SansB',gap=4); t(txt,11,width=86); gap(8)
head('JOINING')
t('Lay squares in a 4 by 6 grid. Holding two squares with right sides together, sl st through the back loops along one edge. Join all rows first, then all columns.')
head('BORDER')
t('With D, work one round as round 4 around the whole blanket, then one round of dc in every stitch, with (2 dc, ch 2, 2 dc) in each corner. Fasten off.')
gap(14); t('This sample pattern was written for Loopkeeper by Ravenmoor Labs. Free to use for personal projects.',9,color=(0.5,0.5,0.55))
c.save()
