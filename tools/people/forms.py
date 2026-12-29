"""forms.py - who there is to be."""
from pose import MINE
A = {n: i for i, n in enumerate(MINE)}
def both(stem, v): return [(f'cheek/{s}-cheek-{stem}', v) for s in 'lr']
def hair(style, wear='hairA', want=(900, 420, 140), ext='png'): return dict(p='hair_' + style, tex=f'hair_{style}_dye.{ext}', tint='hair', wear=wear, want=want, dens=520, hair=True)
def shoe(n, want=(300, 120, 40), socks=False): return dict(piece=None if socks else [0, 1], p='shoes_shoes0%d' % n, tex='outfit_shoes0%d.jpg' % n, tint='own', want=want, dens=420)
def cloth(o, tint, piece=None, want=(1500, 520, 130), ext='jpg', look='dye', **k): return dict(p='outfit_' + o, tex=f'outfit_{o}_{look}.{ext}', tint=tint, piece=piece, want=want, **k)
jeans = lambda o='male_casualsuit06', i=1, up=0: cloth(o, 'bottom', [i], (900, 320, 90), up=up)
belt = lambda J: J[A['waist']][1] + 0.05
CAP, SCARF = dict(make='cap'), dict(make='scarf')
BEARD, MOUST, BAG = dict(make='whiskers', wear='beard'), dict(make='whiskers', wear='moustache'), dict(make='bag')

FY, FM, FO, MY, MM, MO = ['skin_%s_caucasian_%s.jpg' % (a, b) for b in ('female', 'male') for a in ('young', 'middleage', 'old')]
nose = lambda hump=.4, long=.3: [('nose/nose-hump-incr', hump), ('nose/nose-scale-vert-incr', long), ('nose/nose-greek-incr', .3), ('eyebrows/eyebrows-angle-up', .7), ('mouth/mouth-angles-up', .55), ('mouth/mouth-dimples-in', .2)]

FORMS = [
  # the farmer, and the other farmer
  dict(name='her', fine=1.5, tucked=True, shape=dict(male=0, age=1.08, muscle=.62, weight=.5, height=.62, ideal=.8, details=nose(.25, .15) + both('bones-incr', .4) + [('mouth/mouth-angles-up', .35)]), skin=FY, brow='eyebrow001', eyes='darkbrown',
       hide=['outfit_female_elegantsuit01', 'outfit_female_casualsuit01', 'shoes_shoes01'],
       wear=[cloth('female_elegantsuit01', 'top', [0], (1900, 620, 150)), jeans('female_casualsuit01', up=.6), dict(make='under'), shoe(1), hair('ponytail01', want=(1500, 520, 150)), hair('bob02', 'hairB', (560, 240, 90)), hair('long01', 'hairC', (900, 400, 140))]), # the others are the salon's
  dict(name='him', fine=1.5, shape=dict(male=1, age=1.2, muscle=.68, weight=.55, height=.55, ideal=.7, details=nose(.5, .3) + [('chin/chin-width-incr', .4)]), skin=MY, brow='eyebrow008', eyes='darkbrown',
       hide=['outfit_male_casualsuit01', 'shoes_shoes03'],
       wear=[cloth('male_casualsuit01', 'top', only=(belt, lambda J: 99), want=(1700, 560, 140)), cloth('male_casualsuit01', 'bottom', only=(lambda J: -99, belt), want=(1000, 340, 90)), shoe(3), hair('short02', want=(1100, 460, 140)), hair('short04', 'hairB', (440, 220, 70)), hair('short01', 'hairC', (640, 280, 90))]),
  # women
  dict(name='ana', shape=dict(male=0, age=1.0, muscle=.45, weight=.45, height=.55, ideal=.7, details=nose(.3, .2) + [('head/head-oval', .5), ('mouth/mouth-angles-up', .3)]), skin=FY, brow='eyebrow002', eyes='brownlight',
       hide=['outfit_female_casualsuit01', 'shoes_shoes06'],
       wear=[cloth('female_casualsuit01', 'top', [0], (1000, 380, 110), look='solid'), jeans('female_casualsuit01'), shoe(6), hair('long01', 'hairA'), hair('bob02', 'hairB', (900, 420, 140)), BAG]),
  dict(name='lali', shape=dict(male=0, age=1.35, muscle=.45, weight=.62, height=.5, ideal=.5, details=nose(.45, .3) + [('head/head-round', .4)]), skin=FM, brow='eyebrow003', eyes='darkbrown',
       hide=['outfit_female_elegantsuit01'],
       wear=[cloth('female_elegantsuit01', 'top', [0], (1700, 560, 140), lift=.1), cloth('female_elegantsuit01', 'bottom', [1], (500, 200, 60), skirt=True), shoe(3), hair('toigo_inverted_bob', 'hairA', (900, 420, 140)), hair('rehmanpolanski_hair_bun_brown', 'hairB', (1400, 640, 300)), BAG]),
  dict(name='nana', shape=dict(male=0, age=1.15, muscle=.5, weight=.55, height=.55, ideal=.6, details=nose(.5, .35) + [('head/head-square', .3)]), skin=FY, brow='eyebrow001', eyes='brownlight',
       hide=['outfit_wdg_mycenaean_tunic'],
       wear=[cloth('wdg_mycenaean_tunic', 'top', None, (1700, 560, 150), skirt=True), shoe(3), hair('toigo_curled_under_bob', 'hairA', (900, 420, 140)), hair('ponytail01', 'hairB', (1200, 480, 140)), BAG]),
  dict(name='eka', shape=dict(male=0, age=1.25, muscle=.45, weight=.55, height=.52, ideal=.5, details=nose(.35, .25)), skin=FM, brow='eyebrow002', eyes='darkbrown',
       hide=['outfit_male_casualsuit05', 'shoes_shoes03'],
       wear=[cloth('male_casualsuit05', 'top', [0, 2, 3], (1900, 640, 150), white=()), jeans('male_casualsuit05', 1), shoe(3), hair('long01', 'hairA'), hair('bob02', 'hairB', (900, 420, 140)), dict(make='scarf'), BAG]),
  # Her blouse has no sleeves (a height of over 90 would keep them): there is a jacket over it, and they came through that wherever she bent an arm.
  dict(name='bebia', shape=dict(male=0, age=1.85, muscle=.4, weight=.72, height=.32, ideal=.3, details=nose(.6, .4) + [('head/head-round', .3)]), skin=FO, brow='eyebrow004', eyes='darkbrown',
       hide=['outfit_female_elegantsuit01'],
       wear=[cloth('toigo_female_suit', 'top', [0], (1700, 560, 140), ext='png'), cloth('female_elegantsuit01', 'white', [0], (420, 140, 40), only=(lambda J: J[A['waist']][1] + .2, lambda J: 89), lift=-.16), dict(make='under', deep=.3), dict(make='skirt', to=.17, full=1.12), shoe(3), hair('rehmanpolanski_hair_bun_brown', 'hairA', (1200, 560, 280)), SCARF, BAG]),
  # men
  dict(name='gio', shape=dict(male=1, age=1.0, muscle=.55, weight=.45, height=.6, ideal=.7, details=nose(.5, .3)), skin=MY, brow='eyebrow008', eyes='darkbrown',
       hide=['outfit_male_casualsuit01', 'shoes_shoes02'],
       wear=[cloth('male_casualsuit01', 'top', only=(belt, lambda J: 99), want=(1600, 540, 140)), cloth('male_casualsuit01', 'bottom', only=(lambda J: -99, belt), want=(900, 320, 90)), shoe(2), hair('short02', 'hairA', (1000, 440, 140)), hair('short04', 'hairB', (700, 340, 110)), MOUST, CAP, BAG]),
  dict(name='zaza', shape=dict(male=1, age=1.4, muscle=.5, weight=.74, height=.5, ideal=.4, details=nose(.7, .4) + [('head/head-fat-incr', .5), ('stomach/stomach-tone-decr', .6)]), skin=MM, brow='eyebrow012', eyes='brownlight',
       hide=['outfit_male_casualsuit06', 'shoes_shoes01'],
       wear=[cloth('male_casualsuit06', 'top', [0], (1100, 420, 120)), jeans(), shoe(1), hair('short04', 'hairA', (700, 340, 110)), hair('short01', 'hairB', (1000, 420, 130)), MOUST, CAP, BAG]),
  dict(name='levan', shape=dict(male=1, age=1.3, muscle=.55, weight=.58, height=.55, ideal=.5, details=nose(.6, .3) + [('head/head-rectangular', .5)]), skin=MM, brow='eyebrow008', eyes='darkbrown',
       hide=['outfit_male_casualsuit05', 'shoes_shoes03'],
       wear=[cloth('male_casualsuit05', 'top', [0, 2, 3], (1900, 640, 150)), jeans('male_casualsuit05', 1), shoe(3), hair('short02', 'hairA', (1000, 440, 140)), hair('short04', 'hairB', (700, 340, 110)), MOUST, CAP, BAG]),
  dict(name='papa', shape=dict(male=1, age=1.85, muscle=.4, weight=.6, height=.42, ideal=.3, details=nose(.8, .5)), skin=MO, brow='eyebrow010', eyes='brownlight',
       hide=['outfit_male_elegantsuit01', 'shoes_shoes03'],
       wear=[cloth('male_elegantsuit01', 'top', [0], (2300, 720, 170)), cloth('male_elegantsuit01', 'bottom', [1], (900, 320, 90)), shoe(3), hair('short04', 'hairA', (700, 340, 110)), MOUST, CAP]),
  dict(name='mamao', shape=dict(male=1, age=1.6, muscle=.45, weight=.66, height=.5, ideal=.4, details=nose(.5, .4)), skin=MM, brow='eyebrow012', eyes='darkbrown',
       hide=['outfit_mindfront_kimono', 'shoes_shoes03'], bare_not=[8, 5],
       wear=[cloth('mindfront_kimono', 'top', [0], (1700, 560, 150), skirt=True), dict(make='under', tint='top', deep=0, wide=.35), shoe(3), hair('short02', 'hairA', (900, 400, 130)), dict(make='cap', kind='tall')]),
  # children
  dict(name='gogo', shape=dict(male=0, age=.12, muscle=.45, weight=.45, height=.5, details=[('mouth/mouth-angles-up', .4)]), skin=FY, brow='eyebrow002', eyes='darkbrown',
       hide=['outfit_female_casualsuit01', 'shoes_shoes06'],
       wear=[cloth('female_casualsuit01', 'top', [0], (1000, 380, 110), look='solid'), jeans('female_casualsuit01'), shoe(6), hair('long01', 'hairA', (900, 420, 140)), hair('ponytail01', 'hairB', (1200, 480, 140))]),
  dict(name='bichi', shape=dict(male=1, age=.1, muscle=.5, weight=.5, height=.5, details=[('mouth/mouth-angles-up', .6)]), skin=MY, brow='eyebrow002', eyes='darkbrown',
       hide=['outfit_male_casualsuit04', 'shoes_shoes06'],
       wear=[cloth('male_casualsuit04', 'top', [1], (1000, 380, 110), look='solid'), jeans('male_casualsuit04', 0), shoe(6), hair('short02', 'hairA', (1000, 420, 130)), hair('short04', 'hairB', (700, 340, 110)), CAP]),
  dict(name='zurab', shape=dict(male=.5, age=.2, muscle=.5, weight=.5, height=.5, details=[('mouth/mouth-angles-up', .7), ('eyebrows/eyebrows-angle-up', .3)]), skin=FY, brow='eyebrow002', eyes='darkbrown',
       hide=['outfit_male_casualsuit05', 'shoes_shoes06'],
       wear=[cloth('male_casualsuit05', 'top', [0, 2, 3], (1700, 560, 140)), jeans('male_casualsuit05', 1), shoe(6), hair('short04', 'hairA', (700, 340, 110)), hair('ponytail01', 'hairB', (1000, 440, 140)), CAP]),
  # behind a counter
  dict(name='keeper', shape=dict(male=1, age=1.35, muscle=.55, weight=.62, height=.52, ideal=.5, details=nose(.6, .3)), skin=MM, brow='eyebrow012', eyes='darkbrown',
       hide=['outfit_male_casualsuit01', 'shoes_shoes03'],
       wear=[cloth('male_casualsuit01', 'top', only=(belt, lambda J: 99), want=(1600, 540, 140)), cloth('male_casualsuit01', 'bottom', only=(lambda J: -99, belt), want=(900, 320, 90)), shoe(3), hair('short04', 'hairA', (700, 340, 110)), MOUST, dict(make='apron')]),
]
