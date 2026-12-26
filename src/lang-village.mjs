import { dict } from './i18n.mjs'

// ja, en, zh-CN, zh-TW, ko, es, fr, de, pt-BR
export const v = /* @__PURE__ */ dict({
  clearing: ['空き地', 'Clearing', '空地', '空地', '빈터', 'Claro', 'Clairière', 'Lichtung', 'Clareira'],
  cabin: ['山小屋', 'Cabin', '山间小屋', '山中小屋', '산장', 'Cabaña', 'Chalet', 'Berghütte', 'Cabana'],
  mill: ['製材所', 'Sawmill', '锯木厂', '鋸木廠', '제재소', 'Aserradero', 'Scierie', 'Sägewerk', 'Serraria'],
  inn: ['温泉宿', 'Hot spring inn', '温泉旅馆', '溫泉旅館', '온천 여관', 'Balneario', 'Auberge thermale', 'Thermenhotel', 'Pousada termal'],
  hamlet: ['集落', 'Hamlet', '村庄', '村莊', '마을', 'Aldea', 'Hameau', 'Dorf', 'Vila'],
  town: ['大きな街', 'City', '大城市', '大城市', '대도시', 'Ciudad', 'Ville', 'Großstadt', 'Cidade'],
  built: [
    '{0}が完成！', '{0} complete!', '{0}建成了！', '{0}完工了！', '{0} 완성!',
    '¡Nueva construcción! {0}', 'Construction terminée ! {0}', '{0} fertig!', 'Obra concluída! {0}',
  ],
  total: [
    '累計 {0}本', 'Total logs · {0}', '累计 {0} 根', '累計 {0} 根', '누적 {0}개',
    'Troncos · {0}', 'Bûches · {0}', 'Scheite · {0}', 'Troncos · {0}',
  ],
  next: [
    '{0}まで あと{1}本', '{0} · {1} to go', '再劈 {1} 根建成{0}', '再劈 {1} 根蓋好{0}', '{0}까지 {1}개 남음',
    '{0} · {1} más', '{0} · Encore {1}', '{0} · Noch {1}', '{0} · Mais {1}',
  ],
  allBuilt: [
    'すべての施設が完成！', 'Village complete!', '全部设施已建成！', '所有設施都蓋好了！', '모든 건물 완성!',
    '¡Aldea terminada!', 'Village terminé !', 'Dorf fertig!', 'Vila completa!',
  ],
  woodStock: [
    '薪 {0}本　暖かさ {1}%', 'Logs {0} · Heat {1}%', '柴火 {0} 根　暖意 {1}%', '柴火 {0} 根　暖意 {1}%', '장작 {0}개 · 온기 {1}%',
    'Leña {0} · Calor {1} %', 'Bois {0} · Chaleur {1} %', 'Holz {0} · Wärme {1} %', 'Lenha {0} · Calor {1}%',
  ],
  burnt: [
    '{0}本の薪をくべました。', 'Logs added to the fire · {0}', '添了 {0} 根柴。', '添了 {0} 根柴。', '장작 {0}개를 넣었어요.',
    'Leña añadida · {0}', 'Bûches ajoutées au feu · {0}', 'Holz nachgelegt · {0}', 'Lenha na fogueira · {0}',
  ],
  goldCount: [
    '黄金の薪 {0}本', 'Golden logs · {0}', '黄金木柴 {0} 根', '黃金木柴 {0} 根', '황금 장작 {0}개',
    'Troncos de oro · {0}', 'Bûches en or · {0}', 'Goldscheite · {0}', 'Troncos de ouro · {0}',
  ],
  basic: ['山の斧', 'Mountain axe', '山斧', '山斧', '산도끼', 'Hacha de montaña', 'Hache de montagne', 'Bergaxt', 'Machado da montanha'],
  stone: ['石斧', 'Stone axe', '石斧', '石斧', '돌도끼', 'Hacha de piedra', 'Hache de pierre', 'Steinaxt', 'Machado de pedra'],
  katana: ['日本刀', 'Katana', '日本刀', '日本刀', '일본도', 'Katana', 'Katana', 'Katana', 'Katana'],
  gold: ['黄金の斧', 'Golden axe', '黄金斧', '黃金斧', '황금 도끼', 'Hacha de oro', 'Hache en or', 'Goldaxt', 'Machado de ouro'],
  legend: ['伝説の斧', 'Legendary axe', '传说之斧', '傳說之斧', '전설의 도끼', 'Hacha legendaria', 'Hache légendaire', 'Legendäre Axt', 'Machado lendário'],
  short_basic: ['山の斧', 'Basic', '山斧', '山斧', '산도끼', 'Base', 'Base', 'Berg', 'Base'],
  short_stone: ['石斧', 'Stone', '石斧', '石斧', '돌도끼', 'Piedra', 'Pierre', 'Stein', 'Pedra'],
  short_gold: ['黄金の斧', 'Gold', '黄金斧', '黃金斧', '황금', 'Oro', 'Or', 'Gold', 'Ouro'],
  short_legend: ['伝説の斧', 'Legend', '传说之斧', '傳說之斧', '전설', 'Mito', 'Mythe', 'Saga', 'Lenda'],
  starter: ['最初の一本', 'Starting axe', '初始斧头', '初始斧頭', '기본 도끼', 'Hacha inicial', 'Hache de départ', 'Startaxt', 'Machado inicial'],
  oneRun: [
    '一度に 1,000本', '1,000 logs in one run', '单局劈 1,000 根', '單局劈 1,000 根', '한 판에 1,000개',
    '1000 troncos en una partida', '1 000 bûches en une partie', '1.000 Scheite in einer Runde', '1.000 troncos em uma partida',
  ],
  earned: [
    '{0}を獲得！', 'New gear! {0}', '获得{0}！', '獲得{0}！', '{0} 획득!',
    '¡Nuevo equipo! {0}', 'Nouvel équipement ! {0}', 'Neu freigeschaltet! {0}', 'Novo equipamento! {0}',
  ],
  locked: [
    '{0}　未獲得 {1}', '{0}, locked. {1}', '{0}，未解锁，{1}', '{0}，未解鎖，{1}', '{0} 잠김. {1}',
    '{0}, sin desbloquear. {1}', '{0}, à débloquer. {1}', '{0}, gesperrt. {1}', '{0}, por desbloquear. {1}',
  ],
  hint: [
    '斧を選ぶと、装備や獲得条件を確認できます。', 'Tap a tool to equip it or see how to unlock it.',
    '点选工具来装备或查看解锁条件。', '點選工具來裝備或查看解鎖條件。', '도구를 눌러 장착하거나 획득 조건을 확인하세요.',
    'Toca una herramienta para equiparla o ver cómo conseguirla.', 'Touchez un outil pour l’équiper ou voir comment l’obtenir.',
    'Tippe auf ein Werkzeug, um es auszurüsten oder die Bedingungen zu sehen.', 'Toque para equipar ou ver como desbloquear.',
  ],
  requirement: [
    '{0}の獲得条件　{1}', 'Unlock {0} · {1}', '解锁{0} · {1}', '解鎖{0} · {1}', '{0} 획득 조건 · {1}',
    'Desbloquear · {0} · {1}', 'Débloquer · {0} · {1}', '{0} freischalten · {1}', 'Desbloquear · {0} · {1}',
  ],
  equipped: [
    '{0}を装備しました。', 'Equipped · {0}', '已装备{0}。', '已裝備{0}。', '{0} 장착 완료!',
    'En uso · {0}', 'En main · {0}', 'Ausgerüstet · {0}', 'Em uso · {0}',
  ],
  journey: [
    '千本の旅、完走！', '1,000 logs! Journey complete!', '千根之旅，圆满通关！', '千根之旅，圓滿通關！', '천 개의 여정 완료!',
    '¡1000 troncos! ¡Lo lograste!', '1 000 bûches ! Défi réussi !', '1.000 Scheite! Ziel erreicht!', '1.000 troncos! Você conseguiu!',
  ],
  daily: [
    '今日の100本、完走！', 'Daily 100 complete!', '每日100根挑战完成！', '每日100根挑戰完成！', '오늘의 100개 완료!',
    '¡100 del día completados!', 'Défi 100 réussi !', 'Tages-100 geschafft!', '100 do dia concluídos!',
  ],
  stage1: [
    '夕暮れの山小屋', 'Cabin at dusk', '黄昏的山间小屋', '黃昏的山中小屋', '해 질 녘 산장',
    'Cabaña al atardecer', 'Chalet au crépuscule', 'Abend an der Berghütte', 'Cabana ao entardecer',
  ],
  stage2: [
    '星空と焚き火', 'Campfire under the stars', '星空与篝火', '星空與營火', '별빛과 모닥불',
    'Hoguera bajo las estrellas', 'Feu sous les étoiles', 'Lagerfeuer unterm Sternenzelt', 'Fogueira sob as estrelas',
  ],
  stage3: [
    '雪の湖畔', 'Snowy lakeshore', '雪中湖畔', '雪中湖畔', '눈 덮인 호숫가',
    'Lago nevado', 'Lac sous la neige', 'Schnee am See', 'Lago nevado',
  ],
  stage4: [
    '桜の季節', 'Cherry blossom season', '樱花季', '櫻花季', '벚꽃의 계절',
    'Cerezos en flor', 'Cerisiers en fleurs', 'Kirschblüte', 'Cerejeiras em flor',
  ],
  stage5: [
    '御神木の森', 'Sacred grove', '神木之森', '神木之森', '신목의 숲',
    'Bosque sagrado', 'Forêt sacrée', 'Heiliger Hain', 'Bosque sagrado',
  ],
  zen: [
    '好きなときにタップ。終了は右上から', 'Tap at your pace. Exit at the top right.',
    '想劈就点，右上角可退出', '想劈就點，右上角可離開', '편할 때 탭하세요. 종료는 오른쪽 위에서',
    'Toca a tu ritmo. Sal arriba a la derecha.', 'Touchez à votre rythme. Sortie en haut à droite.',
    'Tippe in Ruhe. Ende oben rechts.', 'Toque no seu ritmo. Saia no canto superior direito.',
  ],
  gotGold: [
    '黄金の薪を獲得！', 'Golden log collected!', '获得黄金木柴！', '獲得黃金木柴！', '황금 장작 획득!',
    '¡Tronco de oro conseguido!', 'Bûche en or obtenue !', 'Goldscheit erhalten!', 'Tronco de ouro obtido!',
  ],
  perfect: [
    '会心の一撃！', 'Perfect strike!', '完美一击！', '完美一擊！', '회심의 일격!',
    '¡Golpe perfecto!', 'Coup parfait !', 'Volltreffer!', 'Golpe perfeito!',
  ],
  inside: [
    '中身に注意！', 'Check inside!', '注意里面！', '注意裡面！', '안쪽을 조심해요!',
    '¡Mira dentro!', 'Regardez dedans !', 'Schau hinein!', 'Olhe dentro!',
  ],
  split: [
    '御神木、真っ二つ！', 'Sacred tree split!', '神木一分为二！', '神木一分為二！', '신목이 두 동강!',
    '¡Árbol sagrado partido!', 'Arbre sacré fendu !', 'Heiliger Baum gespalten!', 'Árvore sagrada partida!',
  ],
  remaining: [
    '{0}　あと{1}打！', '{0} · Hits left ×{1}', '{0}　再劈 {1} 下！', '{0}　再劈 {1} 下！', '{0} · {1}번 더!',
    '{0} · Golpes ×{1}', '{0} · Coups ×{1}', '{0} · Schläge ×{1}', '{0} · Golpes ×{1}',
  ],
  giant: [
    '巨大薪', 'Giant log', '巨型木柴', '巨型木柴', '거대 장작',
    'Tronco gigante', 'Bûche géante', 'Riesenstamm', 'Tronco gigante',
  ],
  sacred: [
    '御神木', 'Sacred tree', '神木', '神木', '신목',
    'Árbol sagrado', 'Arbre sacré', 'Heiliger Baum', 'Árvore sagrada',
  ],
  goldLog: [
    '黄金の薪！', 'Golden log!', '黄金木柴！', '黃金木柴！', '황금 장작!',
    '¡Tronco de oro!', 'Bûche en or !', 'Goldscheit!', 'Tronco de ouro!',
  ],
  intro: [
    '薪はタップ　ぬいぐるみは待つ', 'Tap logs. Skip plushies.', '点木柴，放过玩偶', '點木柴，放過玩偶', '장작은 탭, 인형은 통과',
    'Toca troncos. Evita peluches.', 'Touchez le bois. Évitez les peluches.',
    'Tippe auf Holz. Lass Plüsch durch.', 'Toque na lenha. Pule as pelúcias.',
  ],
  blue: [
    'ぬいぐるみは待とう', 'Let plushies pass', '遇到玩偶就等一等', '遇到玩偶就等一等', '인형은 그냥 보내요',
    'Deja pasar los peluches', 'Laissez passer les peluches', 'Lass Kuscheltiere durch', 'Deixe as pelúcias passarem',
  ],
  crate: [
    '割ったら中身を見極めよう', 'Split it, then look inside', '劈开后看清里面', '劈開後看清裡面', '쪼갠 뒤 안을 확인해요',
    'Ábrelo y mira dentro', 'Fendez et regardez dedans', 'Spalten und reinschauen', 'Rache e olhe dentro',
  ],
  nested: [
    '割るたびに中身が変わる！', 'Each layer is different!', '每一层都不一样！', '每一層都不一樣！', '쪼갤 때마다 달라져요!',
    '¡Cada capa es distinta!', 'Chaque couche change !', 'Jede Schicht ist anders!', 'Cada camada é diferente!',
  ],
  costume: [
    '木目があれば薪！', 'Wood grain? Chop!', '有木纹就劈！', '有木紋就劈！', '나뭇결이 보이면 장작!',
    '¿Vetas de madera? ¡Corta!', 'Des veines de bois ? Fendez !', 'Maserung? Zuschlagen!', 'Veios de madeira? Corte!',
  ],
  fake: [
    '縫い目はぬいぐるみ！', 'Stitches? Plushie!', '有缝线的是玩偶！', '有縫線的是玩偶！', '바느질 자국은 인형!',
    '¿Costuras? ¡Peluche!', 'Des coutures ? Peluche !', 'Nähte? Kuscheltier!', 'Costuras? É pelúcia!',
  ],
  fox: [
    'キツネは見送ろう', 'Let the fox pass', '放过狐狸', '放過狐狸', '여우는 그냥 보내요',
    'Deja pasar al zorro', 'Laissez passer le renard', 'Lass den Fuchs durch', 'Deixe a raposa passar',
  ],
})
