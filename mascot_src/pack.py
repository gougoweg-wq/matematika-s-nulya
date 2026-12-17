import json, os, subprocess, sys, math
S='/private/tmp/claude-501/s/784257156949/scratchpad/blender'
OUT='/Users/matveishabasov/marketpulse/RTS_matematika_s_nulya/site/public/mascot'
Q=int(os.environ.get('Q','62'))
CL=[('idle',48,True),('fly',24,True),('wave',36,False),('point',24,False),('draw',48,True),('cheer',36,False),('think',48,True),('oops',24,False),
 ('carry',24,True),('place',36,False),('explain',48,True),('hint',36,False),('draw_line',36,False),('draw_circle',48,False),('draw_scribble',48,True),
 ('grabbed',48,True),('land',36,False),('poke',24,False),('poke2',36,False)]
TIPKEY={'point':'penTip','draw':'penTip','hint':'penTip','draw_line':'penTip','draw_circle':'penTip','draw_scribble':'penTip','carry':'hand','place':'hand'}
EXTRA={'place':{'release':20},'draw_line':{'penDown':[8,24],'bodyDx':-63},'draw_circle':{'penDown':[8,40],'bodyDx':-63},'draw_scribble':{'penDown':[0,47],'bodyDx':-63}}
only=sys.argv[1:]
os.makedirs(OUT,exist_ok=True); os.makedirs(S+'/qa',exist_ok=True)
def run(a): subprocess.run(a,check=True)
man={'fps':24,'frameW':320,'frameH':320,'clips':{}}
for c,n,loop in CL:
    fr=f'{S}/frames/{c}/f_%03d.png'; rows=math.ceil(n/8)
    if not os.path.exists(f'{S}/frames/{c}/meta.json'): continue
    meta=json.load(open(f'{S}/frames/{c}/meta.json')); tk=TIPKEY.get(c); tips=meta['tips'] if tk else None
    if c=='place': tips=[t if i<=20 else tips[20] for i,t in enumerate(tips)]
    man['clips'][c]={'file':c+'.webp','file1x':c+'@1x.webp','frames':n,'cols':8,'loop':loop,'penTip':tips if tk=='penTip' else None}
    if tk=='hand': man['clips'][c]['hand']=tips
    man['clips'][c].update(EXTRA.get(c,{}))
    if only and c not in only: continue
    for px,suf in ((320,''),(160,'@1x')):
        png=f'{S}/qa/{c}{suf}_sheet.png'
        run(['ffmpeg','-y','-loglevel','error','-i',fr,'-vf',f'format=rgba,scale={px}:{px}:flags=lanczos,tile=8x{rows}:color=0x00000000','-frames:v','1',png])
        run(['cwebp','-quiet','-q',str(Q),'-alpha_q','50','-m','6',png,'-o',f'{OUT}/{c}{suf}.webp'])
    dots=''.join(f",drawbox=x={(i%8)*320+t[0]-3:.0f}:y={(i//8)*320+t[1]-3:.0f}:w=6:h=6:color=red:t=fill" for i,t in enumerate(tips)) if tips else ''
    run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i',f'color=c=0x2a2350:s=2560x{rows*320}','-i',f'{S}/qa/{c}_sheet.png','-filter_complex',f'[0][1]overlay{dots}','-frames:v','1',f'{S}/qa/{c}_contact.png'])
    pd=''.join(f",drawbox=x={t[0]-2:.0f}:y={t[1]-2:.0f}:w=4:h=4:color=red:t=fill:enable='eq(n,{i})'" for i,t in enumerate(tips)) if tips else ''
    run(['ffmpeg','-y','-loglevel','error','-f','lavfi','-i','color=c=0x2a2350:s=320x320:r=24','-framerate','24','-stream_loop','2','-i',fr,'-filter_complex',f'[1]scale=320:320:flags=lanczos[a];[0][a]overlay=shortest=1{pd},split[x][y];[x]palettegen[p];[y][p]paletteuse','-loop','0',f'{S}/qa/{c}_preview.gif'])
    print(c, os.path.getsize(f'{OUT}/{c}.webp')//1024,'KB', os.path.getsize(f'{OUT}/{c}@1x.webp')//1024,'KB', round(meta['sec']),'s')
json.dump(man,open(OUT+'/manifest.json','w'),separators=(',',':'))
run(['ffmpeg','-y','-loglevel','error','-i',f'{S}/frames/idle/f_008.png','-vf','scale=320:320:flags=lanczos',f'{S}/qa/poster.png'])
run(['cwebp','-quiet','-q','90','-alpha_q','100',f'{S}/qa/poster.png','-o',OUT+'/poster.webp'])
