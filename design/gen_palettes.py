"""
Generate public/palettes.css from a palette spec, and report WCAG contrast.

Each palette ships a full light and dark token set. Selector shape mirrors
tokens.css so the three theme states keep working per palette:

  :root[data-palette=X]                                   -> light
  @media (dark) :root[data-palette=X]:not([data-theme=light]) -> dark
  :root[data-palette=X][data-theme=dark]                  -> dark

Run:  python design/gen_palettes.py
"""

# ── contrast helpers ─────────────────────────────────────────────────────────

def _lin(c):
    c = c / 255
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4

def lum(hexcolor):
    h = hexcolor.lstrip('#')
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)

def contrast(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


# ── palettes ─────────────────────────────────────────────────────────────────
# Each derived from one of the paintings: its ground, its ink, and the one
# colour the painting actually spends its boldness on.

PALETTES = {
    'starry': {
        'label': 'Starry Night',
        'light': dict(
            ground='#F3F6FC', surface='#FFFFFF', sunken='#E7EDF7', hover='#EDF1FA',
            ink='#141D36', ink2='#36435F', muted='#5A6580', faint='#5A6580',
            rule='#DBE3F0', rule_strong='#C2CDE2',
            accent='#27488C', accent_hover='#1D3A76', accent_soft='#E2EAF8', accent_ink='#FFFFFF',
            warn='#7A5A0E', warn_soft='#F6EFD9', danger='#A03A2C', danger_soft='#F8E6E3',
            info='#2F5F86', info_soft='#E4EEF5',
            b_from='#16294F', b_mid='#22467F', b_to='#2E6BA8',
        ),
        'dark': dict(
            ground='#1B2238', surface='#252D46', sunken='#151B2D', hover='#2C3450',
            ink='#EAEFFA', ink2='#C6CFE4', muted='#A3AEC8', faint='#9BA6C1',
            rule='#333B54', rule_strong='#454E6A',
            accent='#8FB6F2', accent_hover='#A4C6F8', accent_soft='#26314F', accent_ink='#111A2E',
            warn='#E2BA63', warn_soft='#332B18', danger='#EC8C7A', danger_soft='#3A2622',
            info='#8FB4D2', info_soft='#1F2C38',
            b_from='#16294F', b_mid='#22467F', b_to='#2E6BA8',
        ),
    },

    'sunflower': {
        'label': 'Sunflowers',
        'light': dict(
            ground='#FDF9ED', surface='#FFFFFF', sunken='#F4ECD8', hover='#F8F2E2',
            ink='#291F0D', ink2='#4C3D1E', muted='#6B5A31', faint='#6F5E35',
            rule='#E9DFC4', rule_strong='#D4C69F',
            accent='#7A5A0A', accent_hover='#644A08', accent_soft='#F6EDD3', accent_ink='#FFFFFF',
            warn='#8A4B12', warn_soft='#F8E9DA', danger='#A0342A', danger_soft='#F8E5E2',
            info='#3A6070', info_soft='#E5EEF1',
            b_from='#B8860B', b_mid='#D6A526', b_to='#A9C46B',
            b_ink='#2A1F04',
        ),
        'dark': dict(
            ground='#2A2519', surface='#342E20', sunken='#1E1A11', hover='#3C3527',
            ink='#F6F0DF', ink2='#DCD2B8', muted='#B0A588', faint='#A99E82',
            rule='#413A29', rule_strong='#554C37',
            accent='#E7C264', accent_hover='#F0D07C', accent_soft='#3A3220', accent_ink='#231C09',
            warn='#E29A5B', warn_soft='#38281A', danger='#EC8C7A', danger_soft='#3A2622',
            info='#8FB4C4', info_soft='#222E33',
            b_from='#B8860B', b_mid='#D6A526', b_to='#A9C46B',
            b_ink='#2A1F04',
        ),
    },

    'riviera': {
        'label': 'Riviera Dusk',
        'light': dict(
            ground='#F8F6FD', surface='#FFFFFF', sunken='#EEEAF8', hover='#F3F0FB',
            ink='#221C36', ink2='#42385D', muted='#615780', faint='#665C85',
            rule='#E3DDF3', rule_strong='#CCC3E4',
            accent='#56479A', accent_hover='#453880', accent_soft='#E9E4F7', accent_ink='#FFFFFF',
            warn='#8A5A12', warn_soft='#F7EBDA', danger='#A33A38', danger_soft='#F8E6E6',
            info='#3A5F86', info_soft='#E4EDF5',
            b_from='#443A85', b_mid='#6B5BA8', b_to='#8A5636',
        ),
        'dark': dict(
            ground='#2A2540', surface='#332E4D', sunken='#201C31', hover='#3A3558',
            ink='#F0ECFA', ink2='#D0C9E6', muted='#ADA3C9', faint='#A79DC4',
            rule='#3D3757', rule_strong='#4F4770',
            accent='#B0A2EC', accent_hover='#C2B7F3', accent_soft='#332C52', accent_ink='#191331',
            warn='#E4B36A', warn_soft='#33291B', danger='#EE8E8C', danger_soft='#3B2529',
            info='#93B3D8', info_soft='#232B3A',
            b_from='#443A85', b_mid='#6B5BA8', b_to='#8A5636',
        ),
    },

    'emerald': {
        'label': 'Emerald Night',
        'light': dict(
            ground='#F1F8F6', surface='#FFFFFF', sunken='#E1EFEB', hover='#EAF4F1',
            ink='#0E211D', ink2='#2A473F', muted='#4B6860', faint='#4F6C64',
            rule='#D8E8E3', rule_strong='#BCD2CB',
            accent='#0D5B4D', accent_hover='#09483D', accent_soft='#DEEEEA', accent_ink='#FFFFFF',
            warn='#7A5A0E', warn_soft='#F6EFD9', danger='#A03A2C', danger_soft='#F8E6E3',
            info='#2F6070', info_soft='#E3EFF2',
            b_from='#0A3A34', b_mid='#12564C', b_to='#775B12',
        ),
        'dark': dict(
            ground='#1E2C29', surface='#273633', sunken='#16211E', hover='#2E3E3A',
            ink='#E7F3F0', ink2='#C2D8D2', muted='#96ADA7', faint='#90A79F',
            rule='#33443F', rule_strong='#455853',
            accent='#63C9AF', accent_hover='#7BD6BF', accent_soft='#213B35', accent_ink='#0A2019',
            warn='#E0C168', warn_soft='#2E2B18', danger='#EC8C7A', danger_soft='#3A2622',
            info='#88B6C4', info_soft='#1E2E33',
            b_from='#0A3A34', b_mid='#12564C', b_to='#775B12',
        ),
    },

    'quest': {
        'label': 'Quest',
        'light': dict(
            ground='#EFE3C8', surface='#F8F1DF', sunken='#E0CFAB', hover='#EDE0C2',
            ink='#241809', ink2='#43301A', muted='#5F4726', faint='#634B29',
            rule='#CBB58B', rule_strong='#A88C5F',
            accent='#6E4213', accent_hover='#54320D', accent_soft='#E9D9B6', accent_ink='#FFF6E2',
            warn='#7C4E0C', warn_soft='#EEDCB6', danger='#932A1E', danger_soft='#F0D6D0',
            info='#28505F', info_soft='#DCE7EB',
            b_from='#412A14', b_mid='#63432A', b_to='#8A6135',
        ),
        'dark': dict(
            ground='#241C2E', surface='#2E2439', sunken='#1B1524', hover='#382C45',
            ink='#F2E6CC', ink2='#D6C4A2', muted='#B0A084', faint='#A9997D',
            rule='#40334F', rule_strong='#564566',
            accent='#F2C14E', accent_hover='#FFD470', accent_soft='#3B2F20', accent_ink='#2A1D08',
            warn='#E0A93C', warn_soft='#332818', danger='#EC7268', danger_soft='#3A2320',
            info='#7FE3F5', info_soft='#1E2E36',
            b_from='#412A14', b_mid='#63432A', b_to='#8A6135',
        ),
    },
    'cyber': {
        'label': 'Cyberpunk',
        # The original DevJourney palette, recovered from main. Dark is the
        # real one; light is a credible daylight counterpart so the theme
        # switch still works.
        'light': dict(
            ground='#F7F4FF', surface='#FFFFFF', sunken='#EEE9FB', hover='#F3EFFD',
            ink='#1A0F2E', ink2='#3D2A5C', muted='#5E4785', faint='#61498A',
            rule='#E2DAF5', rule_strong='#C9BCE8',
            accent='#7226BE', accent_hover='#5C1E99', accent_soft='#EDE2FB', accent_ink='#FFFFFF',
            warn='#7A5A0E', warn_soft='#F6EFD9', danger='#AD1655', danger_soft='#FBE3EC',
            info='#0A6070', info_soft='#DDEFF3',
            b_from='#3B1170', b_mid='#2B2A8C', b_to='#0E4A5C',
        ),
        'dark': dict(
            ground='#0A0618', surface='#180E33', sunken='#120A28', hover='#20143F',
            ink='#F2EEFF', ink2='#E8E0FF', muted='#B8AADA', faint='#B0A2D2',
            rule='#2E2050', rule_strong='#4A3573',
            accent='#C96FFF', accent_hover='#D992FF', accent_soft='#2A1547', accent_ink='#170830',
            warn='#FFE44D', warn_soft='#302810', danger='#FF4D8D', danger_soft='#3A1428',
            info='#00EEFF', info_soft='#08272E',
            b_from='#3B1170', b_mid='#2B2A8C', b_to='#0E4A5C',
        ),
    },

    'canopy': {
        'label': 'Canopy',
        'light': dict(
            ground='#F6F9F1', surface='#FFFFFF', sunken='#E9F0DF', hover='#F0F5E9',
            ink='#1C2515', ink2='#3B4A2F', muted='#5A6B4C', faint='#5E6F50',
            rule='#DFE9D2', rule_strong='#C3D2B2',
            accent='#3B6A29', accent_hover='#2E5520', accent_soft='#E6F0DE', accent_ink='#FFFFFF',
            warn='#7E5A0E', warn_soft='#F6EFD9', danger='#A03A2C', danger_soft='#F8E6E3',
            info='#31607F', info_soft='#E3EEF4',
            b_from='#2A4820', b_mid='#3F6B34', b_to='#2E5983',
        ),
        'dark': dict(
            ground='#212821', surface='#2B332B', sunken='#181D18', hover='#333C33',
            ink='#EBF2E7', ink2='#C9D5C3', muted='#9DAE96', faint='#97A890',
            rule='#374136', rule_strong='#4A554A',
            accent='#97CC80', accent_hover='#AAD897', accent_soft='#273320', accent_ink='#131F0E',
            warn='#E0BE68', warn_soft='#2F2B18', danger='#EC8C7A', danger_soft='#3A2622',
            info='#8DB4CE', info_soft='#1F2C34',
            b_from='#2A4820', b_mid='#3F6B34', b_to='#2E5983',
        ),
    },
}


# ── contrast audit ───────────────────────────────────────────────────────────
# Every ink is checked against every surface it can actually sit on, plus the
# fixed pairs (button fill, chips, banner).

INKS    = ['ink', 'ink2', 'muted', 'faint']
GROUNDS = ['surface', 'ground', 'sunken', 'accent_soft']
PAIRS   = [('accent_ink', 'accent'), ('accent', 'surface'), ('accent', 'ground'),
           ('accent', 'accent_soft'), ('warn', 'warn_soft'), ('danger', 'danger_soft'),
           ('info', 'info_soft')]
BANNER  = [('b_from',), ('b_mid',), ('b_to',)]

def audit():
    fails = []
    checks = 0
    for pname, p in PALETTES.items():
        for mode in ('light', 'dark'):
            c = p[mode]
            for i in INKS:
                for g in GROUNDS:
                    checks += 1
                    v = contrast(c[i], c[g])
                    if v < 4.5:
                        fails.append(f'{pname}/{mode}  {i} on {g} = {v:.2f}')
            for a, b in PAIRS:
                checks += 1
                v = contrast(c[a], c[b])
                if v < 4.5:
                    fails.append(f'{pname}/{mode}  {a} on {b} = {v:.2f}')
            # Banner text: per-palette override, else white-ish.
            b_ink = c.get('b_ink', '#FFFFFF' if mode == 'light' else '#F2F3F5')
            for (stop,) in BANNER:
                checks += 1
                v = contrast(b_ink, c[stop])
                if v < 4.5:
                    fails.append(f'{pname}/{mode}  banner ink on {stop} = {v:.2f}')
    return checks, fails


# ── css emit ─────────────────────────────────────────────────────────────────

def block(c, indent):
    pad = ' ' * indent
    rows = [
        ('--ground', c['ground']), ('--surface', c['surface']),
        ('--surface-sunken', c['sunken']), ('--surface-hover', c['hover']),
        ('--ink', c['ink']), ('--ink-2', c['ink2']),
        ('--muted', c['muted']), ('--faint', c['faint']),
        ('--rule', c['rule']), ('--rule-strong', c['rule_strong']),
        ('--accent', c['accent']), ('--accent-hover', c['accent_hover']),
        ('--accent-soft', c['accent_soft']), ('--accent-ink', c['accent_ink']),
        ('--warn', c['warn']), ('--warn-soft', c['warn_soft']),
        ('--danger', c['danger']), ('--danger-soft', c['danger_soft']),
        ('--info', c['info']), ('--info-soft', c['info_soft']),
        ('--banner-from', c['b_from']), ('--banner-mid', c['b_mid']),
        ('--banner-to', c['b_to']),
    ]
    if 'b_ink' in c:
        ink = c['b_ink']
        r, g, b = (int(ink.lstrip('#')[i:i+2], 16) for i in (0, 2, 4))
        rows += [('--banner-ink', ink),
                 ('--banner-ink-2', f'rgb({r} {g} {b} / 0.72)'),
                 ('--banner-line', f'rgb({r} {g} {b} / 0.16)')]
    return '\n'.join(f'{pad}{k}: {v};' for k, v in rows)


def emit():
    out = ["""/* ============================================================================
   DEVJOURNEY — PALETTES   (generated by design/gen_palettes.py — do not edit)
   ----------------------------------------------------------------------------
   Each palette is derived from one painting: its ground, its ink, and the one
   colour that painting actually spends its boldness on. No image files — the
   colour does the work, so it costs nothing to load and works offline.

   The default (no data-palette) is the Forest set in tokens.css.
   Every pair below is verified >= 4.5:1 in both light and dark.
   ========================================================================== */
"""]
    for name, p in PALETTES.items():
        out.append(f"\n/* ── {p['label'].upper()} ─────────────────────────────────────────── */\n")
        out.append(f':root[data-palette="{name}"] {{\n{block(p["light"], 2)}\n}}\n')
        out.append('@media (prefers-color-scheme: dark) {\n'
                   f'  :root[data-palette="{name}"]:not([data-theme="light"]) {{\n'
                   f'{block(p["dark"], 4)}\n  }}\n}}\n')
        out.append(f':root[data-palette="{name}"][data-theme="dark"] {{\n{block(p["dark"], 2)}\n}}\n')
    return ''.join(out)


if __name__ == '__main__':
    checks, fails = audit()
    print(f'contrast checks: {checks}')
    if fails:
        print(f'FAILURES ({len(fails)}):')
        for f in fails:
            print('  ' + f)
    else:
        print('all pass >= 4.5:1')
        with open('public/palettes.css', 'w', encoding='utf-8') as fh:
            fh.write(emit())
        print('wrote public/palettes.css')
