# Gera a tripulação com MakeHuman (extensão MPFB, peças CC0) no Blender 4.2.
# Uso: blender -b --factory-startup -P gerar-gente.py -- <pasta de saída> [ids...]
# Com CORPO=1 no ambiente, gera o corpo inteiro com esqueleto (arquivos <id>-corpo).
# Para cada pessoa grava <id>.json + <id>.bin (malhas com expressões) e as texturas em PNG.
import bpy, sys, os, glob, json, array
import addon_utils
addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.clothesservice import ClothesService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
from bl_ext.user_default.mpfb.entities.clothes.mhclo import Mhclo
import numpy as np

args = sys.argv[sys.argv.index("--") + 1:]
SAIDA, SO = args[0], set(args[1:])
CORPO = os.environ.get("CORPO") == "1"
os.makedirs(SAIDA, exist_ok=True)
DADOS = LocationService.get_user_data()
ALVOS = os.path.join(LocationService.get_mpfb_data("targets"))

GENTE = [
    dict(id="iara", f=1, anos=33, raca=dict(caucasian=.6, african=.2, asian=.2), pele="young_caucasian_female", peso=.42, musc=.42, alt=.5, cabelo="long01", sobr="eyebrow011", olho="brown", roupa="toigo_basic_tucked_t-shirt", un="caucasian", rosto={"neck-scale-horiz-decr":0.75, "neck-scale-depth-decr":0.4, "measure-neck-circ-decr":0.3, "measure-shoulder-dist-decr":0.8, "torso-scale-horiz-decr":0.5, "chin-width-decr":0.75, "chin-bones-decr":0.6, "chin-triangle":0.25, "head-oval":0.25, "head-fat-decr":0.3, "nose-hump-decr":0.6, "nose-scale-horiz-decr":0.45, "nose-scale-vert-decr":0.25, "l-eye-scale-incr":0.4, "r-eye-scale-incr":0.4, "mouth-upperlip-volume-incr":0.35, "mouth-lowerlip-volume-incr":0.3, "l-cheek-bones-incr":0.25, "r-cheek-bones-incr":0.25}),
    dict(id="davi", f=0, anos=38, raca=dict(caucasian=.12, african=.03, asian=.85), pele="young_asian_male", peso=.5, musc=.62, alt=.55, cabelo="short01", sobr="eyebrow012", olho="brown", roupa="namuhekam_male_polo_shirt", un="asian"),
    dict(id="lucia", f=1, anos=46, raca=dict(caucasian=.05, african=.9, asian=.05), pele="middleage_african_female", peso=.52, musc=.38, alt=.5, cabelo="braid01", sobr="eyebrow005", olho="brown", roupa="toigo_basic_tucked_t-shirt", un="african"),
    dict(id="teo", f=0, anos=43, raca=dict(caucasian=.9, african=.05, asian=.05), pele="middleage_caucasian_male", peso=.55, musc=.6, alt=.62, cabelo="short02", sobr="eyebrow008", olho="green", roupa="namuhekam_male_polo_shirt", un="caucasian"),
]
LR = lambda n, w: {n.replace("*", "left"): w, n.replace("*", "right"): w}
lr = lambda n, w: {"l-" + n: w, "r-" + n: w}
EXPR = {
    "pisca": LR("eye-*-closure", 1.0),
    "forca": {**LR("eye-*-slit", .75), **LR("eyebrows-*-down", .9), "mouth-retraction": .7, "mouth-parling": .55, "neck-platysma": 1.0, **LR("nose-*-elevation", .5)},
    "sorriso": {"mouth-corner-puller": .6, **LR("eye-*-slit", .18)},
    "mal": {"mouth-depression": .65, **LR("eyebrows-*-inner-up", .9), "mouth-compression": .4},
    "inchado": {**lr("cheek-volume-incr", 1.0), **lr("cheek-inner-incr", .6), **lr("eye-bag-incr", 1.0), **LR("eye-*-slit", .15)},
    "queda": {**lr("cheek-trans-down", 1.0), **lr("eye-bag-incr", .8), "mouth-depression": .3},
    "boca": {"mouth-open": .45},
}


ROSTO = {"chin-width-decr": .5, "neck-scale-horiz-decr": .55, "neck-scale-depth-decr": .3, "mouth-upperlip-volume-incr": .35, "mouth-lowerlip-volume-incr": .3, "nose-scale-horiz-decr": .4, "l-eye-scale-incr": .3, "r-eye-scale-incr": .3, "measure-shoulder-dist-decr": .4}


def achar(tipo, nome, ext="mhclo"):
    r = glob.glob(os.path.join(DADOS, tipo, nome, "*." + ext))
    if not r:
        raise RuntimeError(f"não achei {tipo}/{nome}")
    with open(r[0], errors="ignore") as f:
        t = f.read(4000).lower()
    print("LICENCA", tipo, nome, "CC0" if "cc0" in t else "VERIFICAR: " + " ".join(l for l in t.splitlines() if "licen" in l))
    return r[0]


def idade(a):
    return 0.1875 + (a - 11) / 14 * 0.3125 if a <= 25 else 0.5 + (a - 25) / 65 * 0.5


def alvo(nome, un):
    r = glob.glob(os.path.join(ALVOS, "**", nome + ".target.gz"), recursive=True)
    u = [x for x in r if "/units/" + un + "/" in x]
    if not r:
        raise RuntimeError("sem alvo " + nome)
    return (u or r)[0]


def coords(o):
    dg = bpy.context.evaluated_depsgraph_get(); ev = o.evaluated_get(dg); me = ev.to_mesh()
    a = np.empty(len(me.vertices) * 3, np.float64); me.vertices.foreach_get("co", a); a = a.reshape(-1, 3)
    M = np.array(o.matrix_world); a = a @ M[:3, :3].T + M[:3, 3]; ev.to_mesh_clear()
    return np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)


def imagem(o):
    cor = None
    for m in o.data.materials:
        if m and m.use_nodes:
            for n in m.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image and not any(k in n.image.name.lower() for k in ("normal", "spec", "bump", "rough")):
                    cor = n.image
    return cor


def faz(s):
    bpy.ops.wm.read_factory_settings(use_empty=True); addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
    macro = {"gender": 0.0 if s["f"] else 1.0, "age": idade(s["anos"]), "muscle": s["musc"], "weight": s["peso"], "proportions": .7, "height": s["alt"], "cupsize": .45, "firmness": .5, "race": s["raca"]}
    base = HumanService.create_human(macro_detail_dict=macro, feet_on_ground=True, scale=0.1)
    if s["f"]:
        for k, w in s.get("rosto", ROSTO).items():
            try:
                TargetService.load_target(base, alvo(k, s["un"]), weight=w, name="d_" + k)
            except RuntimeError as e:
                print("SEM", k)
        bpy.context.view_layer.update()
    rig = HumanService.add_builtin_rig(base, "game_engine") if CORPO else None
    HumanService.set_character_skin(achar("skins", s["pele"], "mhmat"), base, skin_type="GAMEENGINE")
    partes = [("pele", base, None)]
    for nome, tipo, qual, classe in [("olhos", "eyes", "high-poly", "Eyes"), ("sobrancelha", "eyebrows", s["sobr"], "Eyebrows"), ("cilios", "eyelashes", "eyelashes01", "Eyelashes"), ("cabelo", "hair", s["cabelo"], "Hair"), ("roupa", "clothes", s["roupa"], "Clothes")]:
        c = achar(tipo, qual); o = HumanService.add_mhclo_asset(c, base, asset_type=classe, subdiv_levels=0)
        partes.append((nome, o, c))
    apaga = np.zeros(len(base.data.vertices), bool)
    for g in base.vertex_groups:
        if "delete" in g.name.lower():
            for v in base.data.vertices:
                if any(x.group == g.index and x.weight > .5 for x in v.groups):
                    apaga[v.index] = True
    for _, o, _ in partes:
        for m in list(o.modifiers):
            o.modifiers.remove(m)
    bpy.context.view_layer.update()
    neutro = {n: coords(o) for n, o, _ in partes}
    morf = {n: {} for n, _, _ in partes}
    for ex, l in EXPR.items():
        nomes = []
        for k, w in l.items():
            TargetService.load_target(base, alvo(k, s["un"]), weight=w, name="x_" + k); nomes.append("x_" + k)
        bpy.context.view_layer.update()
        for n, o, c in partes:
            if c:
                mh = Mhclo(); mh.load(c); mh.clothes = o; ClothesService.fit_clothes_to_human(o, base, mh, set_parent=False)
        bpy.context.view_layer.update()
        for n, o, _ in partes:
            morf[n][ex] = coords(o) - neutro[n]
        for k in nomes:
            base.shape_key_remove(base.data.shape_keys.key_blocks[k])
    topo = neutro["pele"][:13380, 1].max(); corte = -9 if CORPO else topo - 0.47; nome_arq = s["id"] + ("-corpo" if CORPO else "")
    info = {"id": s["id"], "topo": float(topo), "partes": [], "expr": list(EXPR)}; dados = bytearray()

    def poe(a):
        while len(dados) % 4:
            dados.append(0)
        i = len(dados); dados.extend(a.tobytes()); return [i, int(a.size)]
    ossos = [b.name for b in rig.data.bones] if rig else []
    if rig:
        info["ossos"] = []
        for b in rig.data.bones:
            h = rig.matrix_world @ b.head_local; t = rig.matrix_world @ b.tail_local
            info["ossos"].append([b.name, ossos.index(b.parent.name) if b.parent else -1, [round(h.x, 4), round(h.z - float(topo), 4), round(-h.y, 4)], [round(t.x, 4), round(t.z - float(topo), 4), round(-t.y, 4)]])
    for n, o, _ in partes:
        me = o.data; uv = me.uv_layers.active.data; P = neutro[n]; mapa = {}; idx = []; vs = []; uvs = []
        for f in me.polygons:
            v = list(f.vertices)
            if n == "pele" and (max(v) >= 13380 or all(apaga[q] for q in v)):
                continue
            if sum(P[q, 1] for q in v) / len(v) < corte:
                continue
            ids = []
            for li in f.loop_indices:
                q = me.loops[li].vertex_index; u = uv[li].uv; ch = (q, round(u[0], 5), round(u[1], 5))
                if ch not in mapa:
                    mapa[ch] = len(vs); vs.append(q); uvs.append((u[0], u[1]))
                ids.append(mapa[ch])
            for k in range(1, len(ids) - 1):
                idx += [ids[0], ids[k], ids[k + 1]]
        vs = np.array(vs); uvs = np.array(uvs, np.float32); im = imagem(o); tex = None
        if im:
            W, H = im.size; px = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H, W, 4); x0, y0, x1, y1 = 0, 0, W, H
            if n == "pele":
                a, b = uvs.min(0), uvs.max(0); x0, y0, x1, y1 = [int(max(0, z)) for z in (a[0] * W - 4, a[1] * H - 4, b[0] * W + 4, b[1] * H + 4)]; x1, y1 = min(W, x1), min(H, y1)
                uvs = (uvs * [W, H] - [x0, y0]) / [x1 - x0, y1 - y0]; uvs = uvs.astype(np.float32)
            rec = px[y0:y1, x0:x1]; nova = bpy.data.images.new("t_" + n, x1 - x0, y1 - y0, alpha=True); nova.pixels.foreach_set(rec.ravel().copy()); nova.filepath_raw = os.path.join(SAIDA, f"{nome_arq}-{n}.png"); nova.file_format = "PNG"; nova.save(); tex = f"{nome_arq}-{n}"
        p = P[vs].copy(); p[:, 1] -= topo; part = {"nome": n, "tex": tex, "pos": poe(p.astype(np.float32)), "uv": poe(uvs), "idx": poe(np.array(idx, np.uint16 if len(vs) < 65536 else np.uint32)), "morf": {}}
        if rig:
            nomes = {g.index: ossos.index(g.name) for g in o.vertex_groups if g.name in ossos}; si = np.zeros((len(vs), 4), np.uint8); sw = np.zeros((len(vs), 4), np.float32)
            for i, q in enumerate(vs):
                w = sorted(((x.weight, nomes[x.group]) for x in me.vertices[int(q)].groups if x.group in nomes and x.weight > .01), reverse=True)[:4]
                for k, (a, b) in enumerate(w):
                    si[i, k] = b; sw[i, k] = a
                if not w:
                    si[i, 0] = ossos.index("head"); sw[i, 0] = 1
            sw /= sw.sum(1, keepdims=True); part["si"] = poe(si); part["sw"] = poe(np.round(sw * 255).astype(np.uint8))
        for ex in EXPR:
            d = morf[n][ex][vs]; m = float(np.abs(d).max())
            if m > 1e-5:
                part["morf"][ex] = {"esc": m, "d": poe(np.round(d / m * 32767).astype(np.int16))}
        info["partes"].append(part); print("PARTE", s["id"], n, len(vs), len(idx) // 3, tex, {k: round(v["esc"], 4) for k, v in part["morf"].items()})
    open(os.path.join(SAIDA, nome_arq + ".bin.gz"), "wb").write(__import__("gzip").compress(dados, 9, mtime=0)); json.dump(info, open(os.path.join(SAIDA, nome_arq + ".json"), "w"))


for s in GENTE:
    if not SO or s["id"] in SO:
        faz(s); print("PRONTO", s["id"])
