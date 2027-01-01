// =====================================================================
//  Programa ABC full body + D extra (revisão dez/2026)
//  Fonte: gravações de tela serie_A..D_full_revDez2026.mp4
//  unit: 'kg' = carga normal | 'bw' = só repetições | 'add' = carga adicional (peso corporal + extra)
//  Orientações escritas em resumo próprio (pontos-chave de execução).
// =====================================================================

const EXERCISES = {
  seated_db_shoulder_press: {
    name: 'Desenvolvimento sentado com halteres', en: 'Seated Dumbbell Shoulder Press',
    reps: '8-12', unit: 'kg', muscles: 'Ombro (deltoide anterior e lateral), tríceps',
    cues: ['Banco a 80–90°, costas e cabeça apoiadas.', 'Halteres na linha das orelhas, cotovelos levemente à frente do corpo (não abertos a 90°).', 'Empurre para cima e um pouco para dentro, sem bater os halteres no topo.', 'Desça até os halteres ficarem perto da altura do queixo.'],
    mistakes: ['Arquear demais a lombar para ajudar.', 'Encurtar a descida quando a carga pesa.'],
  },
  barbell_deadlift: {
    name: 'Levantamento terra com barra', en: 'Barbell Deadlift',
    reps: '6-10', unit: 'kg', muscles: 'Posterior de coxa, glúteos, eretores da coluna, dorsais',
    cues: ['Pés na largura do quadril, barra sobre o meio do pé.', 'Pegue a barra, desça o quadril até as canelas encostarem e “tire a folga” da barra.', 'Peito aberto, dorsais travadas (imagine apertar laranjas nas axilas).', 'Empurre o chão com as pernas; quadril e ombros sobem juntos. Barra rente ao corpo.', 'No topo, contraia o glúteo sem jogar o tronco para trás.'],
    mistakes: ['Arredondar a lombar.', 'Quadril subir antes da barra sair do chão.', 'Barra se afastando das pernas.'],
  },
  flat_db_press: {
    name: 'Supino reto com halteres', en: 'Flat Dumbbell Press',
    reps: '8-12', unit: 'kg', muscles: 'Peitoral, deltoide anterior, tríceps',
    cues: ['Escápulas juntas e para baixo, leve arco no peito.', 'Cotovelos a ~45–60° do tronco.', 'Desça até sentir alongar o peito, halteres na linha do meio do peito.', 'Empurre para cima aproximando os halteres, sem perder a escápula.'],
    mistakes: ['Cotovelos totalmente abertos (estressa o ombro).', 'Descida curta.'],
  },
  db_chest_supported_row: {
    name: 'Remada com halteres apoiada no banco', en: 'Dumbbell Chest Supported Row (mid/upper back focused)',
    reps: '8-12', unit: 'kg', muscles: 'Meio das costas (romboides, trapézio médio), deltoide posterior',
    cues: ['Banco inclinado a ~30–45°, peito apoiado.', 'Para focar no meio/alto das costas: cotovelos mais abertos (~45° ou mais).', 'Puxe os cotovelos para trás e junte as escápulas no topo.', 'Desça controlando até alongar as costas.'],
    mistakes: ['Tirar o peito do banco para roubar.', 'Puxar só com os braços, sem mexer as escápulas.'],
  },
  barbell_hip_thrust: {
    name: 'Elevação pélvica com barra', en: 'Barbell Hip Thrust',
    reps: '10-15', unit: 'kg', muscles: 'Glúteo máximo, posterior de coxa',
    cues: ['Parte de baixo das escápulas apoiada no banco, barra na dobra do quadril (use proteção).', 'Pés afastados de modo que a canela fique vertical no topo.', 'Queixo levemente para baixo, olhar à frente; costelas “fechadas”.', 'Suba até o quadril ficar alinhado, segure 1 s apertando o glúteo.'],
    mistakes: ['Hiperestender a lombar no topo.', 'Pés longe demais (vira exercício de posterior).'],
  },
  cable_pushdown: {
    name: 'Tríceps na polia (versão amiga do cotovelo)', en: 'Cable Pushdowns (*elbow friendly)',
    reps: '10-15', unit: 'kg', muscles: 'Tríceps',
    cues: ['Use corda ou barra V, o que for mais confortável para o cotovelo.', 'Cotovelos colados ao lado do corpo, leve inclinação do tronco à frente.', 'Estenda totalmente e, na corda, afaste as pontas no final.', 'Volte devagar até ~90° sem deixar os cotovelos subirem.'],
    mistakes: ['Usar o peso do corpo para empurrar.', 'Cotovelos indo para frente na volta.'],
  },
  db_preacher_curl: {
    name: 'Rosca Scott com halter (unilateral)', en: 'Dumbbell Preacher Curl',
    reps: '8-12', perSide: true, unit: 'kg', muscles: 'Bíceps (principalmente porção curta), braquial',
    cues: ['Axila encaixada no topo do apoio, braço todo apoiado.', 'Desça até quase estender o cotovelo, sem relaxar no fundo.', 'Suba girando o punho para fora (supinação) e contraia no topo.', 'Faça todas as repetições de um lado e depois troque.'],
    mistakes: ['Soltar o peso no final da descida.', 'Levantar o ombro/cotovelo do apoio.'],
  },
  barbell_back_squat: {
    name: 'Agachamento livre com barra', en: 'Barbell Back Squat',
    reps: '8-12', unit: 'kg', muscles: 'Quadríceps, glúteos, adutores',
    cues: ['Barra apoiada no trapézio, mãos firmes, cotovelos para baixo.', 'Pés um pouco mais largos que o quadril, pontas levemente para fora.', 'Respire fundo e trave o abdômen antes de descer.', 'Joelhos acompanham a direção das pontas dos pés; desça até o quadril ficar na linha do joelho ou abaixo.', 'Suba empurrando o chão com o pé inteiro.'],
    mistakes: ['Joelhos caindo para dentro.', 'Calcanhar saindo do chão.', 'Tronco “dobrando” na subida (quadril sobe primeiro).'],
  },
  barbell_back_squat_progression: {
    name: 'Agachamento livre (progressão)', en: 'Barbell Back Squat Progression',
    reps: '10-15', unit: 'kg', muscles: 'Quadríceps, glúteos, adutores',
    cues: ['Mesma técnica do agachamento livre, com carga mais leve e foco em amplitude e controle.', 'Desça em ~2–3 s, sem quicar no fundo.', 'Se houver dor no joelho, reduza a carga ou a profundidade até ficar sem dor.'],
    mistakes: ['Aumentar carga com dor articular.', 'Perder a posição do tronco nas últimas repetições.'],
  },
  low_incline_db_press: {
    name: 'Supino inclinado baixo com halteres', en: 'Low Incline Dumbbell Press',
    reps: '8-12', unit: 'kg', muscles: 'Peitoral (porção superior), deltoide anterior, tríceps',
    cues: ['Banco no 1º ou 2º furo (~15–30°).', 'Escápulas juntas e para baixo.', 'Desça os halteres em direção à parte de cima do peito, cotovelos a ~45–60°.', 'Empurre para cima e levemente para dentro.'],
    mistakes: ['Banco muito inclinado (vira exercício de ombro).', 'Ombros subindo em direção às orelhas.'],
  },
  low_incline_barbell_press: {
    name: 'Supino inclinado baixo com barra', en: 'Low Incline Barbell Press',
    reps: '8-12', unit: 'kg', muscles: 'Peitoral (porção superior), deltoide anterior, tríceps',
    cues: ['Banco a ~15–30°, olhos sob a barra.', 'Pegada um pouco mais larga que os ombros, escápulas presas.', 'Desça a barra até o alto do peito (abaixo da clavícula).', 'Empurre para cima e levemente para trás, terminando sobre os ombros.'],
    mistakes: ['Quicar a barra no peito.', 'Abrir demais os cotovelos.'],
  },
  lat_pulldown: {
    name: 'Puxada na polia alta', en: 'Lat Pulldowns',
    reps: '8-12', unit: 'kg', muscles: 'Latíssimo do dorso, bíceps, redondo maior',
    cues: ['Coxas bem presas no apoio, pegada um pouco mais larga que os ombros.', 'Leve inclinação para trás (~10–15°), peito alto.', 'Puxe levando os cotovelos para baixo e para os lados do corpo, barra até o alto do peito.', 'Suba devagar até estender os braços e alongar as costas.'],
    mistakes: ['Jogar o tronco para trás para puxar.', 'Puxar atrás da nuca.'],
  },
  seated_leg_curl: {
    name: 'Mesa flexora sentada', en: 'Seated Leg Curls',
    reps: '10-15', unit: 'kg', muscles: 'Posterior de coxa',
    cues: ['Ajuste o encosto para o joelho alinhar com o eixo da máquina.', 'Trave bem a coxa com o apoio superior.', 'Incline o tronco um pouco à frente para alongar mais o posterior.', 'Flexione até o máximo e volte devagar até quase estender.'],
    mistakes: ['Quadril saindo do banco.', 'Volta rápida, sem controle.'],
  },
  seated_leg_extension: {
    name: 'Cadeira extensora', en: 'Seated Leg Extensions',
    reps: '10-15', unit: 'kg', muscles: 'Quadríceps (com destaque para o reto femoral)',
    cues: ['Joelho alinhado ao eixo da máquina, apoio do tornozelo logo acima do pé.', 'Segure as alças e mantenha o quadril no banco.', 'Estenda até o fim e segure 1 s contraindo.', 'Desça devagar até ~90°.'],
    mistakes: ['Chutar o peso.', 'Tirar o quadril do banco ou arquear a lombar (se doer a lombar, recline menos o encosto ou reduza a carga).'],
  },
  hanging_leg_raise: {
    name: 'Elevação de pernas suspenso', en: 'Hanging Leg Raises',
    reps: '8-15', unit: 'bw', muscles: 'Abdômen (reto abdominal), flexores do quadril',
    cues: ['Pendure-se na barra com ombros ativos (não “soltos”).', 'Eleve as pernas enrolando a pelve para cima (retroversão), não só levantando as coxas.', 'Desça devagar, sem balançar.', 'Iniciante: faça com joelhos dobrados.'],
    mistakes: ['Embalo/balanço.', 'Só flexionar o quadril sem enrolar a coluna.'],
  },
  cable_lateral_raise: {
    name: 'Elevação lateral na polia (unilateral)', en: 'Cable Lateral Raise',
    reps: '10-20', perSide: true, unit: 'kg', muscles: 'Deltoide lateral',
    cues: ['Polia baixa, cabo passando na frente ou atrás do corpo.', 'Leve inclinação do tronco para longe da polia.', 'Eleve o braço para o lado até a linha do ombro, cotovelo levemente dobrado.', 'Desça devagar; a polia mantém tensão em toda a amplitude.'],
    mistakes: ['Encolher o ombro (trapézio assume).', 'Usar impulso do tronco.'],
  },
  leg_press_calf_raise: {
    name: 'Panturrilha no leg press', en: 'Leg Press Calf Raises',
    reps: '10-15', unit: 'kg', muscles: 'Panturrilha (gastrocnêmio)',
    cues: ['Ponta dos pés na borda de baixo da plataforma, joelhos quase estendidos (sem travar).', 'Desça o calcanhar o máximo possível e pause 1–2 s no alongamento.', 'Suba até a ponta dos pés e contraia.', 'Não destrave a trava de segurança sem estar firme.'],
    mistakes: ['Amplitude curta e quicando.', 'Dobrar o joelho para ajudar.'],
  },
  db_romanian_deadlift: {
    name: 'Stiff / terra romeno com halteres (foco posterior)', en: 'Dumbbell Romanian Deadlift (Hamstring focused)',
    reps: '10-15', unit: 'kg', muscles: 'Posterior de coxa, glúteos',
    cues: ['Joelhos levemente dobrados e fixos durante todo o movimento.', 'Leve o quadril para trás, halteres deslizando rente às coxas.', 'Desça até sentir forte alongamento no posterior (geralmente abaixo do joelho), coluna neutra.', 'Volte empurrando o quadril à frente.'],
    mistakes: ['Dobrar mais os joelhos na descida (vira agachamento).', 'Arredondar as costas para descer mais.'],
  },
  decline_db_press: {
    name: 'Supino declinado com halteres', en: 'Decline Dumbbell Press',
    reps: '8-12', unit: 'kg', muscles: 'Peitoral (porção inferior/esternal), tríceps',
    cues: ['Banco levemente declinado, pés presos.', 'Escápulas juntas, halteres descendo na linha da parte baixa do peito.', 'Cotovelos a ~45°.', 'Empurre para cima aproximando os halteres.'],
    mistakes: ['Descida curta.', 'Perder a estabilidade da escápula.'],
  },
  seated_cable_row: {
    name: 'Remada sentada na polia (foco meio/alto das costas)', en: 'Seated Cable Row (mid/upper back focused)',
    reps: '8-12', unit: 'kg', muscles: 'Romboides, trapézio médio, deltoide posterior, dorsais',
    cues: ['Pegada mais aberta (barra larga) para focar o meio/alto das costas.', 'Tronco firme, leve inclinação à frente na fase alongada.', 'Puxe levando os cotovelos para trás e para fora, juntando as escápulas.', 'Volte deixando as escápulas abrirem, sem curvar a lombar.'],
    mistakes: ['Balançar o tronco para frente e para trás.', 'Encolher os ombros.'],
  },
  bulgarian_split_squat: {
    name: 'Agachamento búlgaro (foco glúteo)', en: 'Bulgarian Split Squat (Glute Focused)',
    reps: '8-12', perSide: true, unit: 'kg', muscles: 'Glúteos, quadríceps, adutores',
    cues: ['Pé de trás no banco; pé da frente mais distante do banco (passada longa).', 'Para glúteo: incline o tronco à frente (~30–45°).', 'Desça até a coxa da frente ficar paralela ou abaixo, joelho alinhado com o pé.', 'Suba empurrando com o calcanhar da perna da frente. Faça um lado e depois o outro.'],
    mistakes: ['Passada curta (foca mais quadríceps e estressa o joelho).', 'Joelho caindo para dentro.'],
  },
  barbell_bench_press: {
    name: 'Supino reto com barra', en: 'Barbell Bench Press',
    reps: '8-12', unit: 'kg', muscles: 'Peitoral, deltoide anterior, tríceps',
    cues: ['Olhos sob a barra, escápulas presas, pés firmes no chão.', 'Pegada um pouco mais larga que os ombros, punho reto.', 'Desça a barra até a linha do mamilo/parte baixa do peito, cotovelos a ~45–70°.', 'Empurre para cima e levemente para trás.'],
    mistakes: ['Quicar a barra.', 'Tirar o glúteo do banco.'],
  },
  chest_supported_machine_row: {
    name: 'Remada na máquina com apoio no peito', en: 'Chest Supported Machine Row',
    reps: '8-12', unit: 'kg', muscles: 'Costas (dorsais, romboides, trapézio médio)',
    cues: ['Ajuste o banco para as pegadas ficarem na altura do meio do peito.', 'Peito colado no apoio do início ao fim.', 'Puxe os cotovelos para trás, juntando as escápulas.', 'Volte até alongar totalmente.'],
    mistakes: ['Tirar o peito do apoio.', 'Amplitude curta.'],
  },
  behind_body_cable_curl: {
    name: 'Rosca na polia por trás do corpo', en: 'Behind Body Cable Curls',
    reps: '8-12', unit: 'kg', muscles: 'Bíceps (porção longa, em alongamento)',
    cues: ['De costas para a polia baixa, dê um passo à frente para o braço ficar atrás do tronco.', 'Cotovelo fixo atrás do corpo.', 'Flexione o cotovelo sem deixar ele ir para frente.', 'Volte devagar até estender, sentindo alongar o bíceps.'],
    mistakes: ['Levar o cotovelo para frente na subida.', 'Girar o tronco.'],
  },
  bird_dog: {
    name: 'Bird dog (perdigueiro)', en: 'Bird Dog',
    reps: '5-10', unit: 'bw', muscles: 'Core, eretores, glúteos (estabilidade)',
    cues: ['Em quatro apoios, mãos sob os ombros e joelhos sob o quadril.', 'Estenda o braço e a perna opostos devagar até ficarem alinhados ao tronco.', 'Segure 2–3 s sem girar o quadril; volte e troque o lado.', 'Pense em “empurrar o chão” e manter a coluna parada.'],
    mistakes: ['Levantar a perna alto demais (arqueia a lombar).', 'Pressa.'],
  },
  pull_up: {
    name: 'Barra fixa', en: 'Pull-Ups',
    reps: '6-10', unit: 'add', muscles: 'Latíssimo do dorso, bíceps, trapézio inferior',
    cues: ['Pegada pronada um pouco mais larga que os ombros.', 'Comece com os braços estendidos e ombros ativos (desça as escápulas).', 'Puxe os cotovelos em direção às costelas até o queixo passar a barra.', 'Desça controlando até estender. Use carga extra (cinto) só quando passar do topo da faixa.'],
    mistakes: ['Meia repetição.', 'Embalo com as pernas.'],
  },
  lying_leg_curl: {
    name: 'Mesa flexora deitada', en: 'Lying Leg Curls',
    reps: '10-15', unit: 'kg', muscles: 'Posterior de coxa',
    cues: ['Joelhos logo abaixo da borda do banco, alinhados ao eixo.', 'Quadril pressionado contra o banco.', 'Flexione até o máximo, pause e volte devagar.'],
    mistakes: ['Quadril subindo do banco.', 'Volta sem controle.'],
  },
  sissy_squat: {
    name: 'Sissy squat (peso corporal)', en: 'Bodyweight Sissy Squat',
    reps: '10-20', unit: 'add', muscles: 'Quadríceps (reto femoral)',
    cues: ['Segure em um apoio para equilíbrio.', 'Fique na ponta dos pés e leve os joelhos para frente enquanto inclina o tronco para trás, em linha reta dos joelhos aos ombros.', 'Desça até onde controlar e suba contraindo a coxa.', 'Para progredir, segure uma anilha no peito.'],
    mistakes: ['Dobrar o quadril (vira agachamento comum).', 'Descer além do que o joelho tolera.'],
  },
  cable_fly_mid: {
    name: 'Crucifixo na polia (altura média)', en: 'Seated Mid-Chest Cable Fly',
    reps: '10-15', unit: 'kg', muscles: 'Peitoral (porção média)',
    cues: ['Polias na altura do peito (ou máquina de crucifixo sentado).', 'Cotovelos levemente dobrados e fixos.', 'Abra até sentir alongar o peito, sem passar muito da linha do corpo.', 'Feche “abraçando uma árvore” e contraia no meio.'],
    mistakes: ['Transformar em supino (dobrar e estender o cotovelo).', 'Ombros indo para frente.'],
  },
  lu_raise: {
    name: 'Elevação em “L-U” (Lu raise)', en: 'LU Raises',
    reps: '10-20', unit: 'kg', muscles: 'Deltoides (anterior, lateral) e trapézio superior',
    cues: ['Halteres leves, pegada neutra.', 'Eleve os braços à frente com cotovelos estendidos até acima da cabeça, em arco amplo.', 'Desça pelo mesmo caminho, devagar.', 'Use carga bem leve; o objetivo é amplitude e saúde do ombro.'],
    mistakes: ['Carga pesada demais.', 'Arquear a lombar para subir.'],
  },
  single_leg_calf_raise: {
    name: 'Panturrilha unilateral com carga', en: 'Single Leg Weighted Calf Raise',
    reps: '8-12', perSide: true, unit: 'kg', muscles: 'Panturrilha (gastrocnêmio)',
    cues: ['Ponta do pé em um degrau, halter na mão do mesmo lado; outra mão apoiada.', 'Desça o calcanhar ao máximo e pause 1–2 s.', 'Suba o mais alto possível e contraia.', 'Faça um lado e depois o outro.'],
    mistakes: ['Quicar no fundo.', 'Dobrar o joelho.'],
  },
  dead_bug: {
    name: 'Dead bug', en: 'Dead Bug',
    reps: '5-10', unit: 'bw', muscles: 'Core (transverso, reto abdominal)',
    cues: ['Deitado, braços para o teto, quadril e joelhos a 90°.', 'Cole a lombar no chão e mantenha assim.', 'Estenda o braço e a perna opostos devagar, sem a lombar sair do chão.', 'Volte e troque o lado. Expire ao estender.'],
    mistakes: ['Lombar descolando do chão.', 'Movimento rápido.'],
  },
  reverse_crunch: {
    name: 'Abdominal reverso', en: 'Reverse Crunches',
    reps: '10-20', unit: 'bw', muscles: 'Abdômen (porção inferior do reto abdominal)',
    cues: ['Deitado, joelhos dobrados, mãos ao lado do corpo ou segurando um apoio atrás da cabeça.', 'Enrole a pelve trazendo os joelhos ao peito e tirando o quadril do chão.', 'Desça vértebra por vértebra, devagar.'],
    mistakes: ['Usar impulso das pernas.', 'Só mexer as pernas sem tirar o quadril do chão.'],
  },
  hyperextension: {
    name: 'Hiperextensão no banco 45° (lombar/posterior)', en: 'Hyperextensions (back/hamstring focused)',
    reps: '10-15', unit: 'add', muscles: 'Eretores da coluna, glúteos, posterior de coxa',
    cues: ['Apoio do quadril logo abaixo da crista ilíaca.', 'Desça dobrando no quadril até sentir alongar o posterior.', 'Suba até o corpo ficar em linha reta, sem hiperestender.', 'Para progredir, segure uma anilha no peito.'],
    mistakes: ['Passar da linha reta no topo.', 'Movimento rápido com embalo.'],
  },
};

// p(...) => séries anteriores [kg, reps]; para 'bw' só reps.
const s = (...rows) => rows.map(r => Array.isArray(r) ? { kg: r[0], reps: r[1] } : { kg: null, reps: r });

const PROGRAM = {
  A: {
    title: 'Treino A', subtitle: 'Full body',
    blocks: [
      { ex: 'seated_db_shoulder_press', sets: 3, rest: 60, note: 'Retomando aguentei 18kg 10x', prev: s([18, 11], [18, 10], [18, 9]) },
      { ex: 'barbell_deadlift', sets: 3, rest: 120, note: '25kg na barra preta', prev: s([25, 12], [25, 12], [30, 10]) },
      { superset: true, rounds: 4, rest: 120, items: [
        { ex: 'flat_db_press', prev: s([26, 9], [26, 10], [26, 8], [26, 8]) },
        { ex: 'db_chest_supported_row', prev: s([22, 9], [22, 10], [22, 9], [22, 9]) },
      ] },
      { ex: 'barbell_hip_thrust', sets: 3, rest: 120, prev: s([40, 12], [40, 12], [40, 12]) },
      { superset: true, rounds: 3, rest: 120, items: [
        { ex: 'cable_pushdown', prev: s([25, 13], [25, 9], [22.5, 11]) },
        { ex: 'db_preacher_curl', prev: s([14, 9], [14, 13], [12, 11]) },
      ] },
    ],
  },
  B: {
    title: 'Treino B', subtitle: 'Full body',
    blocks: [
      { ex: 'barbell_back_squat', sets: 3, rest: 120, note: 'Deep: quadril na linha do joelho ao solo 3kg pé', prev: s([30, 10], [30, 11], [35, 12]) },
      { ex: 'low_incline_db_press', sets: 4, rest: 120, note: 'Tentar subir repetição', prev: s([26, 10], [26, 9], [26, 9], [26, 9]) },
      { ex: 'lat_pulldown', sets: 3, rest: 90, prev: s([65, 8], [65, 8], [65, 7]) },
      { superset: true, rounds: 3, rest: 120, items: [
        { ex: 'seated_leg_curl', note: 'De girar', prev: s([65, 14], [65, 14], [65, 13]) },
        { ex: 'seated_leg_extension', note: 'Sentindo lombar na leg', prev: s([75, 8], [70, 9], [60, 10]) },
      ] },
      { superset: true, rounds: 3, rest: 120, items: [
        { ex: 'hanging_leg_raise', prev: s(12, 11, 11) },
        { ex: 'cable_lateral_raise', prev: s([10, 12], [7.5, 12], [7.5, 10]) },
      ] },
      { ex: 'leg_press_calf_raise', sets: 3, rest: 90, note: 'Na máquina 80, em pé era 60', prev: s([80, 13], [60, 12], [50, 12]) },
      { ex: 'cable_pushdown', sets: 3, rest: 90, prev: s([25, 13], [25, 9], [22.5, 11]) },
    ],
  },
  C: {
    title: 'Treino C', subtitle: 'Full body',
    blocks: [
      { ex: 'db_romanian_deadlift', sets: 3, rest: 120, prev: s([26, 14], [26, 14], [26, 12]) },
      { ex: 'decline_db_press', sets: 4, rest: 90, note: 'Mb: 28', prev: s([24, 12], [24, 12], [24, 9], [24, 9]) },
      { ex: 'seated_cable_row', sets: 3, rest: 90, prev: s([60, 12], [60, 9], [60, 9]) },
      { ex: 'bulgarian_split_squat', sets: 3, rest: 60, prev: s([16, 12], [16, 12], [16, 9]) },
      { superset: true, rounds: 4, rest: 120, items: [
        { ex: 'barbell_bench_press', note: 'Máquina: >30', prev: s([23, 10], [22.5, 10], [23, 10], [23, 10]) },
        { ex: 'chest_supported_machine_row', prev: s([46, 8], [45, 7], [45, 10], [45, 9]) },
      ] },
      { superset: true, rounds: 3, rest: 120, items: [
        { ex: 'cable_pushdown', prev: s([25, 11], [25, 9], [22.5, 11]) },
        { ex: 'behind_body_cable_curl', prev: s([12, 10], [12, 11], [12, 9]) },
      ] },
    ],
  },
  D: {
    title: 'Treino D', subtitle: 'Extra (opcional)',
    blocks: [
      { ex: 'bird_dog', sets: 2, rest: 60, prev: [] },
      { ex: 'barbell_back_squat_progression', sets: 3, rest: 120, note: 'Joelho doendo desci pra 20 em 6 dez26', prev: s([30, 12], [30, 15], [35, 12]) },
      { ex: 'low_incline_barbell_press', sets: 4, rest: 120, note: '20kg na barra 8x', prev: s([26, 12], [26, 11], [26, 8], [26, 8]) },
      { ex: 'pull_up', sets: 3, rest: 90, note: '8 com pausa 10s', prev: s([0, 7.5], [0, 8], [0, 7]) },
      { superset: true, rounds: 3, rest: 120, items: [
        { ex: 'lying_leg_curl', prev: s([45, 14], [45, 14], [45, 11]) },
        { ex: 'sissy_squat', note: '10kg 10x', prev: s([0, 14], [0, 14], [0, 14]) },
      ] },
      { superset: true, rounds: 4, rest: 120, items: [
        { ex: 'cable_fly_mid', note: 'Na máquina amarela 25 12x', prev: s([15, 12], [15, 12], [15, 10], [15, 10]) },
        { ex: 'lu_raise', prev: s([8, 9], [8, 9], [6, 10], [6, 10]) },
      ] },
      { superset: true, rounds: 3, rest: 120, items: [
        { ex: 'single_leg_calf_raise', prev: s([20, 15], [20, 15], [20, 15]) },
        { ex: 'dead_bug', prev: s(20, 15, 12) },
      ] },
      { ex: 'reverse_crunch', sets: 3, rest: 60, prev: s(9, 8, 6) },
      { ex: 'hyperextension', sets: 3, rest: 120, prev: s([0, 21], [0, 21]) },
    ],
  },
};

// Semana: 0=dom ... 6=sáb
const DEFAULT_SCHEDULE = { 2: 'A', 4: 'B', 6: 'C', 0: 'D' };
// rodízio e treino extra (opcional); o editor de treinos pode mudar
let ROT = ['A', 'B', 'C'], EXTRA = 'D';

// Vídeo padrão (só do Jeremy Ethier, e só os de técnica do próprio exercício).
// Se você colar outro link no app, o seu vale no lugar deste.
const VIDEOS = {
  seated_db_shoulder_press: 'QAQ64hK4Xxs', barbell_deadlift: 'XxWcirHIwVo',
  flat_db_press: 'QsYre__-aro', low_incline_db_press: 'QsYre__-aro', decline_db_press: 'QsYre__-aro',
  barbell_back_squat: 'gcNh17Ckjgg', barbell_back_squat_progression: 'gcNh17Ckjgg',
  barbell_bench_press: '4Y2ZdHCOXok', low_incline_barbell_press: '4Y2ZdHCOXok',
  db_preacher_curl: 'jjnJHhzZUUM', behind_body_cable_curl: 'jjnJHhzZUUM',
  cable_fly_mid: 'mLgYNdxj-Vw', pull_up: 'D-TL5hDQucI', cable_pushdown: '3jxrjl4B8-U',
};
const VIDEO_NOTA = {
  low_incline_db_press: 'erros do supino com halteres (vale para o inclinado)', decline_db_press: 'erros do supino com halteres (vale para o declinado)',
  low_incline_barbell_press: 'técnica do supino com barra (vale para o inclinado)', db_preacher_curl: 'erros da rosca bíceps', behind_body_cable_curl: 'erros da rosca bíceps',
  cable_pushdown: 'erros no treino de tríceps', barbell_back_squat_progression: 'técnica do agachamento',
};
Object.entries(VIDEOS).forEach(([id, v]) => { EXERCISES[id].yt = 'https://www.youtube.com/watch?v=' + v; EXERCISES[id].ytAutor = 'Jeremy Ethier, em inglês' + (VIDEO_NOTA[id] ? ' · ' + VIDEO_NOTA[id] : ''); });
// exceções escolhidas pelo Kaio (outro canal, quando o Jeremy não tem vídeo de técnica do exercício)
const VIDEOS_OUTROS = { lat_pulldown: ['bNmvKpJSWKM', 'Andrew Kwong (DeltaBolic), em inglês'] };
Object.entries(VIDEOS_OUTROS).forEach(([id, [v, autor]]) => { EXERCISES[id].yt = 'https://www.youtube.com/watch?v=' + v; EXERCISES[id].ytAutor = autor; });

// =====================================================================
//  Músculos trabalhados por exercício (1 = principal, 0.5 = auxiliar)
//  Usado no painel (mapa do corpo e ranking de músculos).
// =====================================================================
const MUSCLES = {
  chest: 'Peito', shoulders: 'Ombros', biceps: 'Bíceps', triceps: 'Tríceps', abs: 'Abdômen',
  lats: 'Dorsais', upperback: 'Trapézio / meio das costas', lowerback: 'Lombar',
  glutes: 'Glúteos', quads: 'Quadríceps', hamstrings: 'Posterior de coxa', calves: 'Panturrilha',
};
const MG = {
  seated_db_shoulder_press: { shoulders: 1, triceps: .5 },
  barbell_deadlift: { hamstrings: 1, glutes: 1, lowerback: 1, upperback: .5, quads: .5 },
  flat_db_press: { chest: 1, shoulders: .5, triceps: .5 },
  db_chest_supported_row: { upperback: 1, lats: .5, shoulders: .5, biceps: .5 },
  barbell_hip_thrust: { glutes: 1, hamstrings: .5 },
  cable_pushdown: { triceps: 1 },
  db_preacher_curl: { biceps: 1 },
  barbell_back_squat: { quads: 1, glutes: 1, lowerback: .5 },
  barbell_back_squat_progression: { quads: 1, glutes: 1, lowerback: .5 },
  low_incline_db_press: { chest: 1, shoulders: .5, triceps: .5 },
  low_incline_barbell_press: { chest: 1, shoulders: .5, triceps: .5 },
  lat_pulldown: { lats: 1, biceps: .5, upperback: .5 },
  seated_leg_curl: { hamstrings: 1 },
  seated_leg_extension: { quads: 1 },
  hanging_leg_raise: { abs: 1 },
  cable_lateral_raise: { shoulders: 1 },
  leg_press_calf_raise: { calves: 1 },
  db_romanian_deadlift: { hamstrings: 1, glutes: .5, lowerback: .5 },
  decline_db_press: { chest: 1, triceps: .5 },
  seated_cable_row: { upperback: 1, lats: .5, biceps: .5, shoulders: .5 },
  bulgarian_split_squat: { glutes: 1, quads: 1 },
  barbell_bench_press: { chest: 1, shoulders: .5, triceps: .5 },
  chest_supported_machine_row: { upperback: 1, lats: 1, biceps: .5 },
  behind_body_cable_curl: { biceps: 1 },
  bird_dog: { abs: .5, lowerback: .5, glutes: .5 },
  pull_up: { lats: 1, biceps: .5, upperback: .5 },
  lying_leg_curl: { hamstrings: 1 },
  sissy_squat: { quads: 1 },
  cable_fly_mid: { chest: 1 },
  lu_raise: { shoulders: 1, upperback: .5 },
  single_leg_calf_raise: { calves: 1 },
  dead_bug: { abs: 1 },
  reverse_crunch: { abs: 1 },
  hyperextension: { lowerback: 1, glutes: .5, hamstrings: .5 },
};
