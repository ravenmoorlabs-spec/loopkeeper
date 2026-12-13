import sys
m=open('master.txt').read().split('\n')
for c in sys.argv[1:]:
    l=open(f'{c}.txt').read().split('\n')
    print(c, ' | '.join(f'{m[i]}={l[i]}' for i in [21,151,226,330,396,470,540,600,668,705,737]))
