// Copia o three.js instalado para lib/, de onde a página carrega.
import fs from 'node:fs';
for (const f of ['three.module.js', 'three.core.js']) { const m = f.replace('.js', '.min.js'), b = 'node_modules/three/build/'; fs.copyFileSync(b + (fs.existsSync(b + m) ? m : f), 'lib/' + (fs.existsSync(b + m) ? m : f)); }
fs.copyFileSync('node_modules/three/LICENSE', 'lib/LICENSE-three.txt'); console.log(fs.readdirSync('lib'));
