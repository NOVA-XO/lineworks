// Newly authored synthetic geometry. No project data or proprietary catalogues.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function trainingGeometry() {
  const knots = [100, 102, 106, 103, 100, 104, 101];
  const samples = Array.from({ length: 31 }, (_, index) => {
    const station = index * 20;
    const segment = Math.min(5, Math.floor(station / 100));
    const elevation = knots[segment] + (knots[segment + 1] - knots[segment]) * (station - segment * 100) / 100;
    return { station, elevation: +elevation.toFixed(3), x: 1000 + station, y: +((elevation - 98) * 10).toFixed(3) };
  });
  const lines = samples.map(p => ({ from: [p.x, 0], to: [p.x, 160], layer: 'TRAIN_GRID' }));
  for (let level = 98; level <= 114; level += 2) lines.push({ from: [1000, (level - 98) * 10], to: [1600, (level - 98) * 10], layer: 'TRAIN_GRID' });
  const texts = [];
  for (let level = 98; level <= 114; level += 2) texts.push({ at: [970, (level - 98) * 10 + 1], content: String(level), height: 3 });
  for (const p of samples) {
    texts.push({ at: [p.x + 2, -28], content: `0+${String(p.station).padStart(3, '0')}`, height: 2.5 });
    texts.push({ at: [p.x + 2, -16], content: p.elevation.toFixed(2), height: 2.5 });
  }
  texts.push({ at: [1000, 340], content: 'TRAINING ROUTE - 600 m - SYNTHETIC DATA', height: 8 });
  texts.push({ at: [1000, 185], content: 'GROUND PROFILE - H 1:1 / V 10:1', height: 6 });
  const polylines = [
    { layer: 'TRAIN_ROUTE', vertices: [[1000, 300], [1600, 300]] },
    { layer: 'TRAIN_GROUND', vertices: samples.map(p => [p.x, p.y]) },
  ];
  return { length: 600, datum: 98, horizontalScale: 1, verticalScale: 10, samples, lines, texts, polylines };
}

// DXF R12 (AC1009): AutoCAD reads it without handles, owners or an OBJECTS section. The earlier AC1015 output lacked
// those (layer PlotStyleName, dictionaries) and AutoCAD 2027 discarded the file ("Invalid or incomplete DXF input").
// R12 table names allow no spaces ("Improper table entry name"), so the style is ISOCPEUR_MON; its font file
// isocpeu_mon.ttf (ISOCPEUR MON) is the one the LineWorks installer installs.
export function trainingDxf(geometry) {
  const pairs = [];
  const add = (...values) => { for (let i = 0; i < values.length; i += 2) pairs.push(`${values[i]}\r\n${values[i + 1]}`); };
  add(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',9,'$INSBASE',10,0,20,0,30,0,9,'$EXTMIN',10,950,20,-40,30,0,9,'$EXTMAX',10,1620,20,360,30,0,9,'$LUNITS',70,2,9,'$INSUNITS',70,6,9,'$MEASUREMENT',70,1,0,'ENDSEC');
  add(0,'SECTION',2,'TABLES');
  add(0,'TABLE',2,'LTYPE',70,1,0,'LTYPE',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB');
  const layers = [['0',7],['TRAIN_ROUTE',2],['TRAIN_GROUND',3],['TRAIN_GRID',8],['TRAIN_LABELS',7]];
  add(0,'TABLE',2,'LAYER',70,layers.length);
  for (const [name,color] of layers) add(0,'LAYER',2,name,70,0,62,color,6,'CONTINUOUS');
  add(0,'ENDTAB',0,'TABLE',2,'STYLE',70,1,0,'STYLE',2,'ISOCPEUR_MON',70,0,40,0,41,1,50,0,71,0,42,2.5,3,'isocpeu_mon.ttf',4,'',0,'ENDTAB');
  add(0,'ENDSEC',0,'SECTION',2,'ENTITIES');
  for (const line of geometry.lines) add(0,'LINE',8,line.layer,10,line.from[0],20,line.from[1],30,0,11,line.to[0],21,line.to[1],31,0);
  for (const polyline of geometry.polylines) {
    add(0,'POLYLINE',8,polyline.layer,66,1,10,0,20,0,30,0,70,0);
    for (const [x,y] of polyline.vertices) add(0,'VERTEX',8,polyline.layer,10,x,20,y,30,0);
    add(0,'SEQEND',8,polyline.layer);
  }
  for (const text of geometry.texts) add(0,'TEXT',8,'TRAIN_LABELS',10,text.at[0],20,text.at[1],30,0,40,text.height,1,text.content,50,0,7,'ISOCPEUR_MON');
  add(0,'ENDSEC',0,'EOF');
  return pairs.join('\r\n') + '\r\n';
}

export async function generateTraining() {
  const output = new URL('../assets/training/', import.meta.url);
  await fs.mkdir(output, { recursive: true });
  const geometry = trainingGeometry();
  await fs.writeFile(new URL('LWW-DWG-001_training-route_v01.dxf', output), trainingDxf(geometry), 'utf8');
  await fs.writeFile(new URL('LWW-DATA-001_training-profile_v01.csv', output), 'station_m,elevation_m\r\n' + geometry.samples.map(p => `${p.station},${p.elevation.toFixed(3)}`).join('\r\n') + '\r\n', 'utf8');
  const lessonPage = await fs.readFile(new URL('../training.html', import.meta.url), 'utf8');
  const lesson = lessonPage.match(/<article id="lesson"[\s\S]*?<\/article>/)?.[0];
  if (!lesson) throw new Error('Training lesson missing');
  const offline = `<!doctype html><html lang="mn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LineWorks — сургалтын заавар</title><style>body{max-width:800px;margin:40px auto;padding:0 24px;font:16px/1.8 system-ui,sans-serif;color:#101b35;background:#fff}section{padding:24px 0;border-bottom:1px solid #cbd1da}h1,h2,h3{line-height:1.3}.lesson-number{color:#766000;font-weight:bold}.lesson-check{border-left:3px solid #9c7b00;padding-left:16px}code{font-family:Consolas,monospace}table{border-collapse:collapse;width:100%}td,th{padding:12px;border:1px solid #cbd1da;text-align:left}@media print{body{margin:0;max-width:none;font-size:11pt}section{break-inside:avoid}}</style></head><body><h1>LineWorks · Анхны 600 метр</h1><p>Сургалтын зохиомол өгөгдөл. Бодит зураг төсөлд ашиглахгүй.</p><p><a href="LWW-DWG-001_training-route_v01.dxf">Трасс ба зүсэлт · DXF</a> · <a href="LWW-DATA-001_training-profile_v01.csv">Газрын цэгүүд · CSV</a></p>${lesson}<h2>Өөрийн үр дүнг тэмдэглэх</h2><table><tr><th>Шалгах зүйл</th><th>Таны үр дүн</th></tr>${['Civil 3D / LineWorks хувилбар','Дамжуулагч, алслалт, бүс, температур','Анкер / завсрын тулгуурын марк','Тулгуурын тоо ба пикетүүд','ZLWCHECK-ийн мэдээлэл','Excel / Word тайлангийн нэр'].map(label=>`<tr><td>${label}</td><td>________________</td></tr>`).join('')}</table><p>Геометрийн тулгалт: трасс 600 м; газрын өндөр 0 м-д 100 м, 200 м-д 106 м, 600 м-д 101 м. Тулгуурын тоо, унжилт, овор (габарит) нь таны тооцооны оролтоос хамаарна.</p></body></html>`;
  await fs.writeFile(new URL('LWW-DOC-001_training-guide_v01.html', output), offline, 'utf8');
  await fs.writeFile(new URL('README.txt', output), 'Zenith LineWorks training kit v01\r\nSynthetic 600 m route and ground profile; not a real engineering project.\r\nOpen LWW-DOC-001_training-guide_v01.html for Mongolian instructions.\r\nOpen the DXF in Civil 3D, then Save As your own DWG.\r\nCSV is a reference for checking elevations, not a required import.\r\nDrawing units: metres. Profile horizontal scale 1; vertical scale 10; datum 98 m.\r\nText style: ISOCPEUR_MON (font ISOCPEUR MON, isocpeu_mon.ttf).\r\nCivil 3D 2026/2027 and a valid LineWorks licence are required to run plugin commands.\r\nThe website illustration is not a calculated result.\r\n', 'utf8');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await generateTraining();
