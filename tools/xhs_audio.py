"""Original 12-bar loop and five cues. Run offline with NumPy and FFmpeg."""
import os, json, subprocess, wave
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[1]/'xhs/audio'
OUT.mkdir(exist_ok=True)
FF = os.environ.get('FFMPEG', Path.home()/'Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1')
R = 44100
rng = np.random.default_rng(8010)


def play(buf, at, midi, amp, length, felt=False):
    t = np.arange(round(length*R))/R
    f = 440*2**((midi-69)/12)
    tone = np.zeros(len(t))
    harmonics = [1,.42,.15,.095,.05,.026] if felt else [.86,.51,.32,.11,.038,.06,.026,.012]
    for i, a in enumerate(harmonics,1):
        phase = 2*np.pi*f*i*(1+.000043*i*i)*t + rng.uniform(-.25,.25)
        hit = np.sin(phase)
        if felt:
            hit = .62*hit+.38*np.sin(phase*1.0016)
        tone += a*hit*np.exp(-(2.8+.9*i)*t/length)
    if not felt:
        noise = np.convolve(rng.normal(size=len(t)),np.ones(9)/9,'same')
        tone += noise*np.exp(-90*t)*.19
    tone *= amp*(1-np.exp(-t*(125 if felt else 380)))*np.clip((length-t)*15,0,1)
    start = round(at*R)
    end = min(len(buf)-start,len(t))
    buf[start:start+end] += tone[:end]
    if end<len(t):
        buf[:len(t)-end] += tone[end:]


def meter(file):
    p = subprocess.run([FF,'-hide_banner','-nostats','-i',file,'-af','loudnorm=print_format=json',
                        '-f','null','-'],capture_output=True,check=True,text=True)
    stats = json.loads(p.stderr[p.stderr.rindex('{'):p.stderr.rindex('}')+1])
    return float(stats['input_i']),float(stats['input_tp'])


def song():
    # D major, three related four-bar phrases. Let tails wrap onto beat one.
    chords = [(38,50,57,61,66),(37,49,57,59,64),(35,47,54,57,62),(31,43,50,59,62),
              (40,52,55,59,66),(33,45,52,59,61),(42,54,57,61,64),(35,47,54,62,66),
              (31,43,50,59,66),(38,50,54,57,64),(40,52,55,59,62),(33,45,52,57,61)]
    melody = [[(1,69),(2.5,71),(3,73)],[(0,76),(2,73),(3,69)],[(.5,66),(1.5,69),(2,71)],[(0,69),(2,67)],
              [(0,66),(1,67),(2,71),(3.5,74)],[(0,73),(2,69)],[(1,76),(2,78),(3,81)],[(0,78),(1.5,76),(2,74)],
              [(.5,71),(1,74),(2,69),(3,67)],[(0,66),(2,64),(3,62)],[(.5,64),(1.5,67),(2,71)],[(0,69),(2,64),(3,61)]]
    x = np.zeros(36*R)
    for bar, chord in enumerate(chords):
        base = bar*3
        for i, k in enumerate([0,2,3,4,1,3,2,4] if bar%2==0 else [0,3,2,4,1,2,3,2]):
            at = base+i*.375+rng.uniform(.002,.016)
            play(x,at,chord[k],[.68,.35,.4,.29,.46,.33,.28,.25][i],2.95 if not i else 1.84)
        for i,(beat,n) in enumerate(melody[bar]):
            play(x,base+beat*.75+.025,n,.72 if not i else .58,2.5,True)
    dry = x.copy()
    for delay in (.026,.047,.093,.153,.202,.314,.435,.602):
        x += np.roll(dry,round(delay*R))*.10*np.exp(-delay*3)
    x = np.tanh(x*.82)
    file = OUT/'bgm.mp3'
    gain = .32
    for _ in range(4):
        subprocess.run([FF,'-y','-v','error','-f','f32le','-ar',str(R),'-ac','1','-i','-',
                        '-map_metadata','-1','-b:a','112k',file],input=(gain*x).astype('<f4').tobytes(),check=True)
        lufs, peak = meter(file)
        print(file.name,lufs,peak)
        if abs(lufs+16)<.2 and peak<=-2.5:
            return
        gain *= 10**((-16-lufs)/20)
    raise ValueError('Check master dynamics')


def cue(name,duration,notes):
    x = np.zeros(round(duration*R))
    for at,n,vol in notes:
        play(x,at,n,vol,duration-at,name!='spin')
    if name=='page':
        t = np.arange(len(x))/R
        hiss = np.convolve(rng.normal(size=len(x)),np.ones(16)/16,'same')
        x += hiss*(np.exp(-((t-.045)/.022)**2)+.52*np.exp(-((t-.105)/.034)**2))
    data = np.rint(x*32767*10**(-4.5/20)/np.max(abs(x))).astype('<i2')
    with wave.open(str(OUT/(name+'.wav')),'wb') as w:
        w.setparams((1,2,R,0,'NONE','NONE'))
        w.writeframes(data.tobytes())


if __name__=='__main__':
    song()
    cue('page',.21,[(0,62,.43),(.026,69,.13)])
    cue('spin',.78,[(i*.054+.004*i*i,n,.55+i*.05) for i,n in enumerate([50,57,62,64,66,69,74])])
    cue('fate',.56,[(0,64,.72),(.105,71,.56)])
    cue('award',.93,[(0,69,.72),(.09,74,.63),(.195,78,.52),(.31,81,.38)])
    cue('ending',1.72,[(0,50,.56),(.07,57,.55),(.16,66,.42),(.34,76,.37),(.66,74,.55)])
