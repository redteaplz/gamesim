import type { QuestionBank, QuizQuestion } from './types';
import { BRAND_QUESTIONS } from './banks/brand';
import { GAMING_QUESTIONS } from './banks/gaming';
import { HK_DRAMA_QUESTIONS } from './banks/hkDrama';
import { MEME_QUESTIONS } from './banks/meme';
import { TW_DRAMA_QUESTIONS } from './banks/twDrama';

export const DEFAULT_BANK_ID = 'general';
export const MIXED_BANK_ID = 'mixed';
export const CUSTOM_BANK_ID = 'custom';

const CUSTOM_STORAGE_KEY = 'partyhub_custom_questions_v1';

const GENERAL_QUESTIONS: QuizQuestion[] = [
  {
    id: 'gen_1',
    prompt: '太陽系中體積最大的行星是哪一顆？',
    options: ['土星', '天王星', '海王星', '木星'],
    correctIndex: 3,
    explanation: '木星是太陽系最大的氣態巨行星，體積可容納超過 1,300 顆地球。',
  },
  {
    id: 'gen_2',
    prompt: '人體中面積與重量最大的器官是什麼？',
    options: ['肝臟', '大腦', '皮膚', '肺臟'],
    correctIndex: 2,
    explanation: '成人皮膚總面積約 1.5 到 2 平方公尺，是人體最大的器官。',
  },
  {
    id: 'gen_3',
    prompt: '台灣最高的山峰是哪一座？',
    options: ['雪山', '玉山', '合歡山', '阿里山'],
    correctIndex: 1,
    explanation: '玉山主峰海拔 3,952 公尺，也是東北亞最高峰。',
  },
  {
    id: 'gen_4',
    prompt: '純水在標準一大氣壓下的沸點是攝氏幾度？',
    options: ['100°C', '90°C', '80°C', '110°C'],
    correctIndex: 0,
    explanation: '一大氣壓下水的冰點為 0°C、沸點為 100°C；高海拔地區沸點會較低。',
  },
  {
    id: 'gen_5',
    prompt: '一年當中，北半球白晝時間最長的一天稱為什麼？',
    options: ['春分', '冬至', '秋分', '夏至'],
    correctIndex: 3,
    explanation: '夏至這天太陽直射北回歸線，北半球會迎來全年最長的白天。',
  },
  {
    id: 'gen_6',
    prompt: '化學元素符號「Au」代表哪一種金屬？',
    options: ['銅', '銀', '金', '鋁'],
    correctIndex: 2,
    explanation: 'Au 源自拉丁文 Aurum（金），Ag 才是銀，Cu 是銅。',
  },
  {
    id: 'gen_7',
    prompt: '世界上面積最大的海洋是哪一個？',
    options: ['大西洋', '太平洋', '北極海', '印度洋'],
    correctIndex: 1,
    explanation: '太平洋面積約佔地球表面積的三分之一，比所有陸地加起來還大。',
  },
  {
    id: 'gen_8',
    prompt: '光在真空中每秒大約可以前進幾公里？',
    options: ['30 萬公里', '3 萬公里', '300 萬公里', '3,000 萬公里'],
    correctIndex: 0,
    explanation: '光速約為每秒 299,792 公里，繞地球赤道一秒可跑超過 7 圈。',
  },
  {
    id: 'gen_9',
    prompt: '奧運五環標誌由哪五種顏色組成？',
    options: ['青、黃、黑、橘、紅', '藍、白、黑、綠、紅', '藍、黃、紫、綠、紅', '藍、黃、黑、綠、紅'],
    correctIndex: 3,
    explanation: '這五色加上白色底，能涵蓋當時所有參賽國國旗中至少一種顏色。',
  },
  {
    id: 'gen_10',
    prompt: '野生企鵝主要棲息在地球的哪個半球？',
    options: ['北半球', '赤道地區', '南半球', '只住在北極'],
    correctIndex: 2,
    explanation: '野生企鵝主要分布在南半球，從南極到南美、紐澳與南非海岸都有蹤跡。',
  },
  {
    id: 'gen_11',
    prompt: '地球大氣層中含量最高的氣體是什麼？',
    options: ['氧氣', '氮氣', '二氧化碳', '氫氣'],
    correctIndex: 1,
    explanation: '空氣中氮氣約占 78%，氧氣約占 21%，其餘為氬氣與二氧化碳等。',
  },
  {
    id: 'gen_12',
    prompt: '世界上陸地面積最大的國家是哪一個？',
    options: ['俄羅斯', '加拿大', '美國', '中國'],
    correctIndex: 0,
    explanation: '俄羅斯橫跨歐亞兩洲，面積超過 1,700 萬平方公里，居世界第一。',
  },
  {
    id: 'gen_13',
    prompt: '成年人正常情況下總共有幾顆恆齒（含智齒）？',
    options: ['28 顆', '30 顆', '36 顆', '32 顆'],
    correctIndex: 3,
    explanation: '成人齒列通常共有 32 顆恆齒，若扣除四顆智齒則為 28 顆。',
  },
  {
    id: 'gen_14',
    prompt: '哪一種動物被公認為目前地球上體型最大的哺乳類？',
    options: ['非洲象', '長頸鹿', '藍鯨', '抹香鯨'],
    correctIndex: 2,
    explanation: '藍鯨體長可達 30 公尺、重逾 150 公噸，是已知地球歷史上最大的動物。',
  },
  {
    id: 'gen_15',
    prompt: '日本的首都是哪一座城市？',
    options: ['大阪', '東京', '京都', '橫濱'],
    correctIndex: 1,
    explanation: '東京自 1868 年明治維新後成為日本的首都與政治經濟中心。',
  },
  {
    id: 'gen_16',
    prompt: '彩虹的七種顏色從「外側」到「內側」的順序，第一個是什麼顏色？',
    options: ['紅色', '藍色', '黃色', '紫色'],
    correctIndex: 0,
    explanation: '主虹由外而內依序是紅、橙、黃、綠、藍、靛、紫。',
  },
  {
    id: 'gen_17',
    prompt: '人類血型中，通常被稱為「萬能輸血者」的是哪一種紅血球血型（不計 Rh）？',
    options: ['A 型', 'B 型', 'AB 型', 'O 型'],
    correctIndex: 3,
    explanation: 'O 型紅血球表面不含 A、B 抗原，緊急情況下常作為泛用供血來源。',
  },
  {
    id: 'gen_18',
    prompt: '世界上最長的河流傳統上多指哪一條？',
    options: ['長江', '密西西比河', '尼羅河', '恆河'],
    correctIndex: 2,
    explanation: '非洲的尼羅河全長約 6,650 公里，傳統上被列為世界最長河流之一。',
  },
  {
    id: 'gen_19',
    prompt: '鑽石是由哪一種化學元素組成的？',
    options: ['矽', '碳', '鐵', '鈣'],
    correctIndex: 1,
    explanation: '鑽石與石墨都是純碳（C）的同素異形體，差別在於原子排列結構不同。',
  },
  {
    id: 'gen_20',
    prompt: '章魚總共有幾顆心臟？',
    options: ['3 顆', '2 顆', '1 顆', '4 顆'],
    correctIndex: 0,
    explanation: '章魚有 3 顆心臟，其中 2 顆負責將血液打向鰓部，1 顆輸送至全身。',
  },
  {
    id: 'gen_21',
    prompt: '埃及知名的「吉薩大金字塔」位於哪一座城市附近？',
    options: ['亞歷山大港', '阿斯旺', '路克索', '開羅'],
    correctIndex: 3,
    explanation: '吉薩金字塔群就在埃及首都開羅郊區，已有超過 4,500 年歷史。',
  },
  {
    id: 'gen_22',
    prompt: '太陽系中表面平均溫度最高的行星是哪一顆？',
    options: ['水星', '火星', '金星', '木星'],
    correctIndex: 2,
    explanation: '金星雖離太陽比水星遠，但濃厚二氧化碳大氣造成極端溫室效應，表面高達約 460°C。',
  },
  {
    id: 'gen_23',
    prompt: '標準足球比賽中，每一隊在場上最多有幾名球員（含守門員）？',
    options: ['9 人', '11 人', '10 人', '12 人'],
    correctIndex: 1,
    explanation: '十一人制足球每隊含 1 名守門員與 10 名場上球員。',
  },
  {
    id: 'gen_24',
    prompt: '下列哪一種水果的鉀含量與熱量轉換速度常被運動員拿來補充能量？',
    options: ['香蕉', '檸檬', '芭樂', '西瓜'],
    correctIndex: 0,
    explanation: '香蕉富含碳水化合物與鉀離子，方便攜帶且有助於補充電解質。',
  },
  {
    id: 'gen_25',
    prompt: '一年中的「閏年」二月會有幾天？',
    options: ['27 天', '28 天', '30 天', '29 天'],
    correctIndex: 3,
    explanation: '地球公轉約需 365.24 天，因此每四年左右於二月多出一天成為 29 日。',
  },
  {
    id: 'gen_26',
    prompt: '世界著名的「自由女神像」是哪一個國家送給美國的禮物？',
    options: ['英國', '義大利', '法國', '德國'],
    correctIndex: 2,
    explanation: '法國於 1886 年將自由女神像贈予美國，以慶祝美國獨立一百週年。',
  },
  {
    id: 'gen_27',
    prompt: '化學元素週期表中，原子序第 1 號的元素是什麼？',
    options: ['氦', '氫', '氧', '碳'],
    correctIndex: 1,
    explanation: '氫（H）是原子序 1 的元素，也是宇宙中含量最豐富的元素。',
  },
  {
    id: 'gen_28',
    prompt: '地球上陸地面積最小的洲是哪一洲？',
    options: ['大洋洲', '南美洲', '歐洲', '南極洲'],
    correctIndex: 0,
    explanation: '大洋洲以澳洲大陸與太平洋諸島為主，是七大洲中陸地面積最小的一洲。',
  },
  {
    id: 'gen_29',
    prompt: '測量地震規模常用的是哪一種分級標準？',
    options: ['蒲福風級', '分貝', '攝氏溫標', '芮氏規模'],
    correctIndex: 3,
    explanation: '芮氏規模常用來描述地震釋放能量的大小；風力則使用蒲福風級。',
  },
  {
    id: 'gen_30',
    prompt: '人體中哪一種維生素可以透過曬太陽由皮膚自行合成？',
    options: ['維生素 A', '維生素 C', '維生素 D', '維生素 E'],
    correctIndex: 2,
    explanation: '適量日曬可讓皮膚將前驅物合成維生素 D，有助於鈣質吸收與骨骼健康。',
  },
  {
    id: 'gen_31',
    prompt: '義大利的「比薩斜塔」最初原本是要作為什麼用途建造的？',
    options: ['燈塔', '鐘樓', '瞭望台', '天文台'],
    correctIndex: 1,
    explanation: '比薩斜塔其實是比薩主教座堂的獨立式鐘樓，因地基鬆軟而傾斜。',
  },
  {
    id: 'gen_32',
    prompt: '下列哪一種動物是唯一真正能持續「飛行」的哺乳類？',
    options: ['蝙蝠', '飛鼠', '蜜袋鼯', '企鵝'],
    correctIndex: 0,
    explanation: '飛鼠與蜜袋鼯只能「滑翔」，蝙蝠才是唯一具備主動拍翼飛行能力的哺乳類。',
  },
  {
    id: 'gen_33',
    prompt: '台灣本島最南端的鵝鑾鼻燈塔位於哪一個縣市？',
    options: ['台東縣', '花蓮縣', '高雄市', '屏東縣'],
    correctIndex: 3,
    explanation: '鵝鑾鼻燈塔位於屏東縣恆春鎮墾丁國家公園內，是台灣著名的地標。',
  },
  {
    id: 'gen_34',
    prompt: '國際標準時區的基準「格林威治子午線（本初經線）」位於哪座城市？',
    options: ['巴黎', '紐約', '倫敦', '柏林'],
    correctIndex: 2,
    explanation: '本初經線通過英國倫敦格林威治皇家天文台，經度定為 0 度。',
  },
  {
    id: 'gen_35',
    prompt: '世界上最深的海溝位於太平洋西側，它的名稱是？',
    options: ['波多黎各海溝', '馬里亞納海溝', '爪哇海溝', '秘魯海溝'],
    correctIndex: 1,
    explanation: '馬里亞納海溝的挑戰者深淵水深將近 11,000 公尺，比聖母峰高度還深。',
  },
  {
    id: 'gen_36',
    prompt: '常見的「藍芽（Bluetooth）」無線技術名稱是紀念歷史上哪一國的國王？',
    options: ['丹麥', '法國', '英國', '西班牙'],
    correctIndex: 0,
    explanation: '藍芽得名自 10 世紀統一丹麥與挪威部落的「藍芽哈拉爾德」國王。',
  },
  {
    id: 'gen_37',
    prompt: '下列哪一個國家的國旗「不是」長方形或正方形？',
    options: ['瑞士', '加拿大', '梵蒂岡', '尼泊爾'],
    correctIndex: 3,
    explanation: '尼泊爾國旗是全球唯一非矩形國旗，由兩個上下重疊的三角形組成。',
  },
  {
    id: 'gen_38',
    prompt: '蜜蜂除了釀造蜂蜜，牠們在生態系中最關鍵的貢獻是什麼？',
    options: ['淨化地下水', '分解枯葉', '協助植物授粉', '驅趕蛇類'],
    correctIndex: 2,
    explanation: '蜜蜂採蜜時會傳播花粉，讓全球多數開花植物與農作物順利結果。',
  },
  {
    id: 'gen_39',
    prompt: '標準排球比賽中，每一隊在場上同時有幾名球員？',
    options: ['5 人', '6 人', '7 人', '9 人'],
    correctIndex: 1,
    explanation: '室內排球賽制每隊場上為 6 名球員，前排 3 人、後排 3 人。',
  },
  {
    id: 'gen_40',
    prompt: '人體哪一個部位擁有數量最多的骨頭？',
    options: ['手部（含手腕）', '臉部', '胸腔', '骨盆'],
    correctIndex: 0,
    explanation: '單一隻手（含腕骨、掌骨與指骨）就有 27 塊骨頭，雙手合計 54 塊。',
  },
  {
    id: 'gen_41',
    prompt: '電影界最高榮譽之一「奧斯卡金像獎」的小金人獎座造型是拿著什麼？',
    options: ['獎盃', '火炬', '權杖', '長劍'],
    correctIndex: 3,
    explanation: '奧斯卡小金人是一位雙手持騎士長劍、立於五輻電影膠捲上的金像。',
  },
  {
    id: 'gen_42',
    prompt: '世界上面積最大的熱帶雨林是哪一座？',
    options: ['剛果雨林', '東南亞雨林', '亞馬遜雨林', '澳洲雨林'],
    correctIndex: 2,
    explanation: '亞馬遜雨林涵蓋南美九國，擁有極高的生物多樣性與氣候調節能力。',
  },
  {
    id: 'gen_43',
    prompt: '我們平常說的「溫室效應」，下列哪一種氣體是主要的溫室氣體之一？',
    options: ['氮氣', '二氧化碳', '氖氣', '氦氣'],
    correctIndex: 1,
    explanation: '二氧化碳、甲烷與水氣都能吸收紅外線熱輻射，是主要的溫室氣體。',
  },
  {
    id: 'gen_44',
    prompt: '「咖啡豆」在植物學上其實是咖啡樹果實的哪一個部分？',
    options: ['種子', '果皮', '花苞', '根莖'],
    correctIndex: 0,
    explanation: '成熟的紅色咖啡櫻桃果實裡面通常包裹著兩顆種子，烘焙後即是咖啡豆。',
  },
  {
    id: 'gen_45',
    prompt: '標準國際象棋（西洋棋）開局時，棋盤上一共有幾顆棋子？',
    options: ['16 顆', '24 顆', '36 顆', '32 顆'],
    correctIndex: 3,
    explanation: '黑白雙方各有 16 顆棋子，開局合計共 32 顆棋子在 64 格棋盤上對弈。',
  },
  {
    id: 'gen_46',
    prompt: '北極熊的皮膚在白色毛髮底下的真實顏色是什麼？',
    options: ['粉紅色', '白色', '黑色', '淡黃色'],
    correctIndex: 2,
    explanation: '北極熊皮膚呈黑色以便吸收熱能，且透明中空的毛髮散射光線看起來像白色。',
  },
  {
    id: 'gen_47',
    prompt: '世界上使用母語人口最多、同時也是聯合國六大官方語言之一的是？',
    options: ['法語', '中文', '阿拉伯語', '俄語'],
    correctIndex: 1,
    explanation: '中文母語人口超過十億，聯合國六大官方語言為中、英、法、俄、西、阿。',
  },
  {
    id: 'gen_48',
    prompt: '日常測量噪音大小時使用的單位「dB」中文稱為什麼？',
    options: ['分貝', '赫茲', '伏特', '焦耳'],
    correctIndex: 0,
    explanation: '分貝（dB）用來表示聲音響度等級，赫茲（Hz）則用來衡量聲音頻率。',
  },
  {
    id: 'gen_49',
    prompt: '著名的畫作《蒙娜麗莎》目前收藏於法國哪一座博物館？',
    options: ['奧賽美術館', '龐畢度中心', '大英博物館', '羅浮宮'],
    correctIndex: 3,
    explanation: '達文西的《蒙娜麗莎》永久典藏於巴黎羅浮宮，是館內最具代表性的鎮館之寶。',
  },
  {
    id: 'gen_50',
    prompt: '一小時等於幾秒？',
    options: ['600 秒', '1,800 秒', '3,600 秒', '7,200 秒'],
    correctIndex: 2,
    explanation: '1 小時有 60 分鐘、每分鐘 60 秒，60 × 60 = 3,600 秒。',
  },
];

const ANIME_QUESTIONS: QuizQuestion[] = [
  {
    id: 'ani_1',
    prompt: '在《航海王》中，主角蒙其·D·魯夫最標誌性的穿戴與稱號是？',
    options: ['黑刀魯夫', '草帽魯夫', '火拳魯夫', '紅髮魯夫'],
    correctIndex: 1,
    explanation: '這頂草帽是紅髮傑克託付給魯夫的寶物，也是草帽海賊團的象徵。',
  },
  {
    id: 'ani_2',
    prompt: '在《鬼滅之刃》中，主角竈門炭治郎為了救變成鬼的妹妹而踏上旅程，妹妹的名字是？',
    options: ['竈門禰豆子', '蝴蝶忍', '甘露寺蜜璃', '栗花落香奈乎'],
    correctIndex: 0,
    explanation: '禰豆子雖然變成鬼，仍保留保護人類與哥哥的意志。',
  },
  {
    id: 'ani_3',
    prompt: '在《七龍珠》中，要集齊幾顆龍珠才能召喚神龍實現願望？',
    options: ['5 顆', '6 顆', '9 顆', '7 顆'],
    correctIndex: 3,
    explanation: '1 星球到 7 星球共七顆龍珠齊聚時，神龍就會現身。',
  },
  {
    id: 'ani_4',
    prompt: '在《火影忍者》中，主角漩渦鳴人最招牌的攻擊忍術是哪一個？',
    options: ['千鳥', '天照', '螺旋丸', '月讀'],
    correctIndex: 2,
    explanation: '螺旋丸是第四代火影開發的 A 級忍術，由自來也傳授給鳴人。',
  },
  {
    id: 'ani_5',
    prompt: '在《進擊的巨人》中，主角艾連・葉卡最初立志加入的是哪個兵團？',
    options: ['駐紮兵團', '調查兵團', '訓練兵團', '憲兵團'],
    correctIndex: 1,
    explanation: '調查兵團負責走出城牆探索外界與對抗巨人，徽章為「自由之翼」。',
  },
  {
    id: 'ani_6',
    prompt: '在《名偵探柯南》中，工藤新一變小的原因是什麼？',
    options: [
      '被黑衣組織灌下毒藥 APTX-4869',
      '被時光機故障送回過去',
      '許願後觸發魔法詛咒',
      '實驗室爆炸產生的副作用',
    ],
    correctIndex: 0,
    explanation: 'APTX-4869 原本被當作致命毒藥使用，卻意外讓新一的身體縮小成小學生。',
  },
  {
    id: 'ani_7',
    prompt: '在《寶可夢》經典動畫中，小智的第一隻夥伴寶可夢是？',
    options: ['小火龍', '傑尼龜', '妙蛙種子', '皮卡丘'],
    correctIndex: 3,
    explanation: '小智遲到沒拿到御三家，意外與不愛待在精靈球的皮卡丘展開旅程。',
  },
  {
    id: 'ani_8',
    prompt: '在《咒術迴戰》中，五條悟的「領域展開」名稱是什麼？',
    options: ['伏魔御廚子', '嵌合暗翳庭', '無量空處', '坐殺博徒'],
    correctIndex: 2,
    explanation: '「無量空處」會向對手腦中灌入無窮無盡的資訊，使其瞬間動彈不得。',
  },
  {
    id: 'ani_9',
    prompt: '在《灌籃高手》中，櫻木花道就讀的高中是哪一間？',
    options: ['陵南高中', '湘北高中', '海南大附屬', '翔陽高中'],
    correctIndex: 1,
    explanation: '紅髮問題兒童櫻木花道在湘北高中籃球隊從零開始成長。',
  },
  {
    id: 'ani_10',
    prompt: '宮崎駿執導、榮獲奧斯卡最佳動畫長片的吉卜力經典作品是哪一部？',
    options: ['《神隱少女》', '《魔女宅急便》', '《魔法公主》', '《龍貓》'],
    correctIndex: 0,
    explanation: '《神隱少女》於 2003 年奪得第 75 屆奧斯卡最佳動畫長片獎。',
  },
  {
    id: 'ani_11',
    prompt: '在《間諜家家酒》中，能夠聽見別人內心想法的超能力女孩叫什麼名字？',
    options: ['約兒', '尤利', '貝琪', '安妮亞'],
    correctIndex: 3,
    explanation: '安妮亞是代號「實驗體 007」的讀心術少女，最喜歡花生與間諜動畫。',
  },
  {
    id: 'ani_12',
    prompt: '在《哆啦A夢》中，哆啦A夢最害怕的生物是什麼？',
    options: ['狗', '蟑螂', '老鼠', '蛇'],
    correctIndex: 2,
    explanation: '哆啦A夢原本有黃色身體與耳朵，因耳朵被機器鼠咬掉而對老鼠有陰影。',
  },
  {
    id: 'ani_13',
    prompt: '在《排球少年！！》中，主角日向翔陽所就讀的學校是哪一間？',
    options: ['青葉城西', '烏野高中', '音駒高中', '白鳥澤'],
    correctIndex: 1,
    explanation: '日向翔陽嚮往烏野高中的「小巨人」，因此進入烏野排球部與影山搭檔。',
  },
  {
    id: 'ani_14',
    prompt: '在《航海王》中，草帽海賊團的廚師香吉士發誓絕不用哪個部位戰鬥？',
    options: ['雙手', '左腳', '右腳', '頭部'],
    correctIndex: 0,
    explanation: '香吉士認為廚師的雙手是拿來做料理的，所以戰鬥只使用踢技。',
  },
  {
    id: 'ani_15',
    prompt: '在《航海王》中，喬巴吃下了哪一顆惡魔果實才能像人類一樣說話？',
    options: ['鹿鹿果實', '花花果實', '橡膠果實', '人人果實'],
    correctIndex: 3,
    explanation: '原本是藍鼻子馴鹿的喬巴吃下「人人果實」後獲得智慧與人類型態。',
  },
  {
    id: 'ani_16',
    prompt: '在《鬼滅之刃》中，炎柱的名字是什麼？',
    options: ['宇髓天元', '冨岡義勇', '煉獄杏壽郎', '時透無一郎'],
    correctIndex: 2,
    explanation: '煉獄杏壽郎以熾熱正義感與「燃燒你的心靈」名言深受觀眾喜愛。',
  },
  {
    id: 'ani_17',
    prompt: '在《鬼滅之刃》中，我妻善逸最擅長的呼吸法流派是？',
    options: ['水之呼吸', '雷之呼吸', '風之呼吸', '霞之呼吸'],
    correctIndex: 1,
    explanation: '善逸雖只練成雷之呼吸壹之型「霹靂一閃」，卻將它磨練到極致。',
  },
  {
    id: 'ani_18',
    prompt: '在《獵人 Hunter×Hunter》中，奇犽原本出身於哪一個職業的家族？',
    options: ['殺手家族', '賞金獵人', '皇家騎士', '魔法師'],
    correctIndex: 0,
    explanation: '奇犽來自知名的暗殺世家「揍敵客家族」，從小接受嚴苛訓練。',
  },
  {
    id: 'ani_19',
    prompt: '在《葬送的芙莉蓮》中，芙莉蓮屬於哪一個長壽種族？',
    options: ['矮人', '龍人', '魔族', '精靈'],
    correctIndex: 3,
    explanation: '精靈族擁有極長壽命，芙莉蓮因此常在漫長歲月中體會人與人相遇的意義。',
  },
  {
    id: 'ani_20',
    prompt: '在《鋼之鍊金術師》中，愛德華與阿爾馮斯觸犯「人體鍊成」後，阿爾馮斯的靈魂被附著在哪裡？',
    options: ['木偶', '懷錶', '鎧甲', '雕像'],
    correctIndex: 2,
    explanation: '愛德華犧牲右臂將弟弟阿爾的靈魂固定在一副古老鋼鐵鎧甲上。',
  },
  {
    id: 'ani_21',
    prompt: '在《死亡筆記本》中，死神路克最喜歡吃什麼水果？',
    options: ['香蕉', '蘋果', '草莓', '橘子'],
    correctIndex: 1,
    explanation: '路克對人間的紅蘋果極度執著，沒吃到還會渾身不自在。',
  },
  {
    id: 'ani_22',
    prompt: '在《我的英雄學院》中，主角綠谷出久繼承歐爾麥特的「個性」名稱是什麼？',
    options: ['One For All', 'All For One', '爆破', '半冷半燃'],
    correctIndex: 0,
    explanation: '「One For All」是可以一代代累積並傳承力量的特殊個性。',
  },
  {
    id: 'ani_23',
    prompt: '在《進擊的巨人》中，「人類最強士兵」稱號指的是誰？',
    options: ['艾爾文團長', '萊納', '米卡莎', '里維兵長'],
    correctIndex: 3,
    explanation: '里維・阿卡曼擁有壓倒性的立體機動戰鬥技巧與潔癖性格。',
  },
  {
    id: 'ani_24',
    prompt: '在《新世紀福音戰士》中，碇真嗣駕駛的是哪一號機？',
    options: ['零號機', '貳號機', '初號機', '參號機'],
    correctIndex: 2,
    explanation: '紫綠配色的初號機是真嗣駕駛的主角機體，也是系列最具代表性的意象。',
  },
  {
    id: 'ani_25',
    prompt: '在《龍貓》中，龍貓在公車站等車時曾接過小月遞來的什麼物品？',
    options: ['便當', '雨傘', '毛巾', '帽子'],
    correctIndex: 1,
    explanation: '小月將雨傘借給龍貓後，龍貓高興地跳起讓樹上水滴落下並回贈種子。',
  },
  {
    id: 'ani_26',
    prompt: '在《魔女宅急便》中，陪著魔女琪琪一起去修行會說話的黑貓叫什麼？',
    options: ['吉吉', '卡爾西法', '波妞', '貓老師'],
    correctIndex: 0,
    explanation: '毒舌卻貼心的黑貓「吉吉」是琪琪最要好的旅伴。',
  },
  {
    id: 'ani_27',
    prompt: '在《霍爾的移動城堡》中，控制整座城堡移動的火焰惡魔叫什麼名字？',
    options: ['無臉男', '湯婆婆', '白龍', '卡爾西法'],
    correctIndex: 3,
    explanation: '卡爾西法與霍爾訂下契約，只要它熄滅，城堡與霍爾都會有危險。',
  },
  {
    id: 'ani_28',
    prompt: '在《櫻桃小丸子》中，小丸子的本名是什麼？',
    options: ['野比桃子', '春日桃子', '櫻桃子', '山田小丸'],
    correctIndex: 2,
    explanation: '小丸子本名櫻桃子，其實也是原作者的筆名。',
  },
  {
    id: 'ani_29',
    prompt: '在《蠟筆小新》中，野原家收養的白色狗狗叫什麼名字？',
    options: ['阿福', '小白', '波奇', '忠犬'],
    correctIndex: 1,
    explanation: '小白是小新撿回家的聰明毛孩，最擅長「棉花糖」絕招。',
  },
  {
    id: 'ani_30',
    prompt: '在《火影忍者》中，旗木卡卡西總是把哪一種物品帶在身上翻看？',
    options: ['親熱天堂', '捲軸地圖', '木葉日報', '數學課本'],
    correctIndex: 0,
    explanation: '卡卡西是自來也所寫小說《親熱天堂》的超級鐵粉。',
  },
  {
    id: 'ani_31',
    prompt: '在《咒術迴戰》中，主角虎杖悠仁吞下誰的手指而成為宿主？',
    options: ['夏油傑', '漏瑚', '真人', '兩面宿儺'],
    correctIndex: 3,
    explanation: '虎杖為了救下學長姐而吞下特級咒物「兩面宿儺」的手指。',
  },
  {
    id: 'ani_32',
    prompt: '在《名偵探柯南》中，柯南的蝴蝶結變聲器與強化踢力球鞋是誰發明的？',
    options: ['毛利小五郎', '灰原哀', '阿笠博士', '服部平次'],
    correctIndex: 2,
    explanation: '阿笠博士是新一家的鄰居科學家，為柯南打造了各種實用道具。',
  },
  {
    id: 'ani_33',
    prompt: '在《你的名字。》中，男女主角透過什麼現象展開跨越時空的連結？',
    options: ['看見未來', '交換身體', '時間靜止', '進入畫中'],
    correctIndex: 1,
    explanation: '東京少年立花瀧與糸守町少女宮水三葉在夢中不定期交換彼此身體。',
  },
  {
    id: 'ani_34',
    prompt: '在《孤獨搖滾！》中，極度社恐卻吉他超強的粉髮主角綽號叫什麼？',
    options: ['小孤獨', '虹夏', '喜多醬', '涼學姊'],
    correctIndex: 0,
    explanation: '後藤一里在網路上以「吉他英雄」聞名，進樂團後被稱為「小孤獨」。',
  },
  {
    id: 'ani_35',
    prompt: '在《一拳超人》中，主角埼玉原本是怎麼把自己鍛鍊成一拳無敵的？',
    options: ['吃下神祕果實', '修煉祖傳秘笈', '接受外星科技改造', '每天伏地挺身、仰臥起坐、深蹲各 100 下與長跑 10 公里'],
    correctIndex: 3,
    explanation: '埼玉持續三年做看似普通的基礎體能訓練，結果把頭髮也練掉成了最強英雄。',
  },
  {
    id: 'ani_36',
    prompt: '在《遊戲王》中，武藤遊戲最著名的王牌怪獸卡是哪一張？',
    options: ['青眼白龍', '真紅眼黑龍', '黑魔導', '時間魔術師'],
    correctIndex: 2,
    explanation: '黑魔導是遊戲最信賴的王牌怪獸，青眼白龍則是海馬瀨人的代表卡。',
  },
  {
    id: 'ani_37',
    prompt: '在《數碼寶貝大冒險》中，太一的夥伴亞古獸進化後的成熟期是？',
    options: ['加魯魯獸', '暴龍獸', '巴多拉獸', '天使獸'],
    correctIndex: 1,
    explanation: '亞古獸在危機時刻會進化為體型巨大的橙色「暴龍獸」。',
  },
  {
    id: 'ani_38',
    prompt: '在《美少女戰士》中，月野兔變身後的經典台詞是「我要代替誰懲罰你」？',
    options: ['月亮', '太陽', '星星', '銀河'],
    correctIndex: 0,
    explanation: '經典名句「我要代替月亮懲罰你！」至今仍是動漫界最耳熟能詳的台詞。',
  },
  {
    id: 'ani_39',
    prompt: '在《鏈鋸人》中，陪伴澱治並成為他心臟的可愛電鋸惡魔叫什麼名字？',
    options: ['帕瓦', '蕾潔', '真紀真', '波奇塔'],
    correctIndex: 3,
    explanation: '小橘狗造型的「波奇塔」是澱治最珍視的夥伴，與他訂下契約拯救了性命。',
  },
  {
    id: 'ani_40',
    prompt: '在《灌籃高手》中，被譽為湘北「超級新人」冷靜得分王的球員是誰？',
    options: ['宮城良田', '三井壽', '流川楓', '赤木剛憲'],
    correctIndex: 2,
    explanation: '流川楓擁有頂級進攻天賦，是櫻木花道最大的勁敵與隊友。',
  },
  {
    id: 'ani_41',
    prompt: '在《灌籃高手》中，三井壽跪在安西教練面前說出的經典台詞是什麼？',
    options: [
      '「我是天才！」',
      '「教練，我想打籃球！」',
      '「現在放棄的話，比賽就結束了。」',
      '「稱霸全國！」',
    ],
    correctIndex: 1,
    explanation: '這句熱血告白是《灌籃高手》最令人動容的名場面之一。',
  },
  {
    id: 'ani_42',
    prompt: '在《銀魂》中，主角坂田銀時除了甜食之外，最常隨身攜帶的武器是什麼？',
    options: ['洞爺湖木刀', '武士刀', '鎖鏈', '手裏劍'],
    correctIndex: 0,
    explanation: '阿銀總是在腰間插著寫有「洞爺湖」字樣的木刀走跳江戶。',
  },
  {
    id: 'ani_43',
    prompt: '在《七龍珠》中，悟空最招牌的能量波絕招叫什麼？',
    options: ['靈丸', '魔貫光殺砲', '氣圓斬', '龜派氣功'],
    correctIndex: 3,
    explanation: '龜派氣功是龜仙人所創、由悟空發揚光大的經典必殺技。',
  },
  {
    id: 'ani_44',
    prompt: '在《神隱少女》中，千尋的父母因為偷吃了什麼東西而被變成豬？',
    options: ['金幣', '毒蘑菇', '神明祭品食物', '藥草'],
    correctIndex: 2,
    explanation: '父母未經允許大吃神明享用的美食，因此受到懲罰變成豬。',
  },
  {
    id: 'ani_45',
    prompt: '在《藍色監獄》中，為了打造世界第一的哪一個位置球員而設立培訓計畫？',
    options: ['守門員', '前鋒（射手）', '後衛', '總教練'],
    correctIndex: 1,
    explanation: '藍色監獄專門培養擁有強烈「利己主義」的頂級前鋒射手。',
  },
  {
    id: 'ani_46',
    prompt: '在《夏目友人帳》中，平時偽裝成肥胖招財貓陪伴夏目的大妖怪叫什麼？',
    options: ['貓咪老師（斑）', '犬夜叉', '殺生丸', '黑仔'],
    correctIndex: 0,
    explanation: '貓咪老師本體是威嚴的白狐「斑」，為了吃好吃的和拿友人帳常賴在夏目身邊。',
  },
  {
    id: 'ani_47',
    prompt: '在《庫洛魔法使》中，負責守護庫洛牌的黃色小獸被小櫻稱為什麼？',
    options: ['小葵', '斯比', '露娜', '小可'],
    correctIndex: 3,
    explanation: '封印之獸可魯貝洛斯（小可）雖然平常像布偶，實際上是太陽屬性的守護者。',
  },
  {
    id: 'ani_48',
    prompt: '在《刀劍神域》中，第一季主角桐人受困的 VR 死亡遊戲簡稱是什麼？',
    options: ['ALO', 'GGO', 'SAO', 'UW'],
    correctIndex: 2,
    explanation: 'SAO（Sword Art Online）共有 10,000 名玩家被困在浮遊城艾恩葛朗特。',
  },
  {
    id: 'ani_49',
    prompt: '在《排球少年！！》中，烏野高中與哪一間學校之間的宿敵對決被稱為「垃圾場的決戰」？',
    options: ['梟谷學園', '音駒高中', '稻荷崎高中', '伊達工業'],
    correctIndex: 1,
    explanation: '「烏鴉」烏野與「貓咪」音駒多年來保持著熱血的宿敵情誼與羈絆。',
  },
  {
    id: 'ani_50',
    prompt: '在《SPY×FAMILY 間諜家家酒》中，男主角黃昏的任務「梟計畫」要求他組建什麼？',
    options: ['假裝的一家人', '地下樂團', '秘密足球隊', '偵探事務所'],
    correctIndex: 0,
    explanation: '黃昏為了接近目標人物，臨時收養了安妮亞並與約兒組成溫馨的假家庭。',
  },
];

const MUSIC_QUESTIONS: QuizQuestion[] = [
  {
    id: 'mus_1',
    prompt: '標準直立或平台鋼琴一共有幾個琴鍵（白鍵＋黑鍵）？',
    options: ['61 鍵', '88 鍵', '76 鍵', '96 鍵'],
    correctIndex: 1,
    explanation: '標準鋼琴共有 88 鍵，由 52 個白鍵與 36 個黑鍵組成。',
  },
  {
    id: 'mus_2',
    prompt: '最常見的標準木吉他與電吉他一共有幾條弦？',
    options: ['6 條', '4 條', '8 條', '12 條'],
    correctIndex: 0,
    explanation: '標準吉他為 6 弦，定音由粗到細依序是 E-A-D-G-B-E。',
  },
  {
    id: 'mus_3',
    prompt: '五線譜中最常見的「高音譜號」，又稱為什麼譜號？',
    options: ['D 譜號', 'F 譜號', 'C 譜號', 'G 譜號'],
    correctIndex: 3,
    explanation: '高音譜號的漩渦中心繞在第二線上，代表中央 C 上方的 G 音（Sol）。',
  },
  {
    id: 'mus_4',
    prompt: '樂譜上的力度記號「f（forte）」代表什麼意思？',
    options: ['弱／小聲', '漸快', '強／大聲', '突停'],
    correctIndex: 2,
    explanation: 'forte 在義大利文中意為「強」，相對的 piano（p）則代表「弱」。',
  },
  {
    id: 'mus_5',
    prompt: '後世譽為「樂聖」、創作《命運》與《歡樂頌》的德國作曲家是誰？',
    options: ['莫札特', '貝多芬', '蕭邦', '巴哈'],
    correctIndex: 1,
    explanation: '貝多芬晚年即使幾乎完全失聰，仍完成了不朽的第九號交響曲《合唱》。',
  },
  {
    id: 'mus_6',
    prompt: 'C 大調音階「Do、Re、Mi、Fa、Sol、La、Si」對應的英文字母音名順序是？',
    options: [
      'C、D、E、F、G、A、B',
      'A、B、C、D、E、F、G',
      'D、E、F、G、A、B、C',
      'C、E、G、A、B、D、F',
    ],
    correctIndex: 0,
    explanation: '音名以 A 為基準，但 C 大調的主音 Do 對應的正是 C 音。',
  },
  {
    id: 'mus_7',
    prompt: '下列哪一種樂器屬於「銅管樂器」？',
    options: ['長笛', '單簧管', '薩克斯風', '小號'],
    correctIndex: 3,
    explanation: '薩克斯風與長笛雖然常為金屬製，但分類上都屬於「木管樂器」，小號才是銅管樂器。',
  },
  {
    id: 'mus_8',
    prompt: '樂曲拍號為「3/4 拍」時，通常具有哪一種舞曲的節奏感？',
    options: ['進行曲', '雷鬼', '圓舞曲（華爾滋）', '藍調'],
    correctIndex: 2,
    explanation: '「強－弱－弱」的三拍子律動正是華爾滋（圓舞曲）最鮮明的特色。',
  },
  {
    id: 'mus_9',
    prompt: '標準交響樂團開演前，通常由哪一種樂器吹出標準音「A」讓全團調音？',
    options: ['小提琴', '雙簧管', '長號', '鋼琴'],
    correctIndex: 1,
    explanation: '雙簧管音色穿透力強且音準穩定，因此被用來當作全團的調音基準。',
  },
  {
    id: 'mus_10',
    prompt: '在十二平均律中，一個標準「八度」音程總共包含幾個半音？',
    options: ['12 個', '8 個', '7 個', '16 個'],
    correctIndex: 0,
    explanation: '鋼琴上每個八度內有 7 個白鍵與 5 個黑鍵，合計剛好 12 個半音。',
  },
  {
    id: 'mus_11',
    prompt: '被譽為「音樂神童」、創作《小夜曲》與《魔笛》的奧地利作曲家是？',
    options: ['貝多芬', '舒伯特', '海頓', '莫札特'],
    correctIndex: 3,
    explanation: '莫札特幼年即展現驚人音樂天賦，一生創作超過六百部作品。',
  },
  {
    id: 'mus_12',
    prompt: '被譽為「鋼琴詩人」的波蘭浪漫派作曲家是誰？',
    options: ['李斯特', '德布西', '蕭邦', '拉赫曼尼諾夫'],
    correctIndex: 2,
    explanation: '蕭邦的作品幾乎都以鋼琴為主，包含夜曲、練習曲與波蘭舞曲等經典。',
  },
  {
    id: 'mus_13',
    prompt: '標準小提琴有幾條弦？',
    options: ['3 條', '4 條', '5 條', '6 條'],
    correctIndex: 1,
    explanation: '小提琴有 4 條弦，定音由低到高為 G-D-A-E。',
  },
  {
    id: 'mus_14',
    prompt: '樂譜上的「p（piano）」力度記號代表什麼？',
    options: ['小聲／弱', '大聲', '快速', '慢速'],
    correctIndex: 0,
    explanation: 'piano 在義大利文意為「柔和、弱」，pp（pianissimo）則代表非常弱。',
  },
  {
    id: 'mus_15',
    prompt: '小提琴家族中，體型最大、音域最低且多採站姿或高腳椅演奏的是？',
    options: ['中提琴', '大提琴', '曼陀林', '低音提琴'],
    correctIndex: 3,
    explanation: '低音提琴（Double Bass）體型最高大，提供樂團厚實的低音支撐。',
  },
  {
    id: 'mus_16',
    prompt: '《四季》小提琴協奏曲是哪一位巴洛克時期義大利作曲家的代表作？',
    options: ['巴哈', '韓德爾', '韋瓦第', '羅西尼'],
    correctIndex: 2,
    explanation: '韋瓦第的《四季》以生動音符描繪春、夏、秋、冬四種季節氛圍。',
  },
  {
    id: 'mus_17',
    prompt: '下列哪一種記號用來表示「將該音升高半音」？',
    options: ['降記號 ♭', '升記號 ♯', '還原記號 ♮', '延長記號 𝄐'],
    correctIndex: 1,
    explanation: '升記號 ♯ 使音高上升半音，降記號 ♭ 則降低半音。',
  },
  {
    id: 'mus_18',
    prompt: '現代標準調音常將中央 C 上方的標準音 A4 定義為幾赫茲（Hz）？',
    options: ['440 Hz', '432 Hz', '415 Hz', '480 Hz'],
    correctIndex: 0,
    explanation: '國際標準音高 A4 = 440 Hz，是目前樂器調音與音叉最通用的基準。',
  },
  {
    id: 'mus_19',
    prompt: '最常見的夏威夷傳統撥弦小樂器「烏克麗麗（Ukulele）」有幾條弦？',
    options: ['3 條', '8 條', '6 條', '4 條'],
    correctIndex: 3,
    explanation: '標準烏克麗麗共有 4 條尼龍弦，音色明亮輕快。',
  },
  {
    id: 'mus_20',
    prompt: '流行樂團中最常見的標準貝斯（Electric Bass）通常有幾條弦？',
    options: ['3 條', '6 條', '4 條', '7 條'],
    correctIndex: 2,
    explanation: '標準電貝斯為 4 弦，音高比吉他最低的四條弦低一個八度。',
  },
  {
    id: 'mus_21',
    prompt: '五線譜中的「低音譜號」又稱為什麼譜號？',
    options: ['G 譜號', 'F 譜號', 'C 譜號', 'A 譜號'],
    correctIndex: 1,
    explanation: '低音譜號兩點夾住的第四線代表中央 C 下方的 F 音（Fa）。',
  },
  {
    id: 'mus_22',
    prompt: '在四分音符等於一拍（4/4 拍）時，一個「全音符」共佔幾拍？',
    options: ['4 拍', '2 拍', '3 拍', '1 拍'],
    correctIndex: 0,
    explanation: '4/4 拍中全音符佔 4 拍、二分音符 2 拍、四分音符 1 拍、八分音符半拍。',
  },
  {
    id: 'mus_23',
    prompt: '「無伴奏純人聲合唱」通常稱為？',
    options: ['交響曲', '圓舞曲', '協奏曲', '阿卡貝拉（A cappella）'],
    correctIndex: 3,
    explanation: '阿卡貝拉完全不使用樂器伴奏，以人聲堆疊出旋律、和聲與節奏。',
  },
  {
    id: 'mus_24',
    prompt: '英國傳奇搖滾樂團「披頭四（The Beatles）」源自於哪一座城市？',
    options: ['倫敦', '曼徹斯特', '利物浦', '愛丁堡'],
    correctIndex: 2,
    explanation: '披頭四四位成員皆來自英國港口城市利物浦，是現代流行音樂史的里程碑。',
  },
  {
    id: 'mus_25',
    prompt: '樂譜上的速度用語「Allegro」代表什麼速度？',
    options: ['極慢', '快板', '慢板', '靜止'],
    correctIndex: 1,
    explanation: 'Allegro 原意為「輕快、活潑」，在樂譜中表示快板速度。',
  },
  {
    id: 'mus_26',
    prompt: '創作《給愛麗絲（Für Elise）》鋼琴小品的作曲家是？',
    options: ['貝多芬', '巴哈', '蕭邦', '舒曼'],
    correctIndex: 0,
    explanation: '《給愛麗絲》是貝多芬的經典鋼琴曲，也是台灣垃圾車最具辨識度的旋律。',
  },
  {
    id: 'mus_27',
    prompt: '下列哪一種樂器屬於「木管樂器」？',
    options: ['小號', '法國號', '長號', '單簧管（豎笛）'],
    correctIndex: 3,
    explanation: '單簧管使用竹片震動發聲，屬於典型的木管樂器。',
  },
  {
    id: 'mus_28',
    prompt: '音樂術語「BPM」指的是什麼？',
    options: ['音高幅度', '樂曲總長度', '每分鐘節拍數', '麥克風數量'],
    correctIndex: 2,
    explanation: 'BPM 為 Beats Per Minute 的縮寫，數字越大代表歌曲速度越快。',
  },
  {
    id: 'mus_29',
    prompt: '在鋼琴鍵盤上，一個標準的「C 大三和弦」由哪三個音組成？',
    options: ['C - D - G', 'C - E - G', 'C - F - A', 'C - E - A'],
    correctIndex: 1,
    explanation: 'C 大三和弦即 Do - Mi - Sol，聽起來明亮穩定。',
  },
  {
    id: 'mus_30',
    prompt: '傳統「爵士鼓」組合中最基礎、負責踩打低音「蹦蹦」聲的大鼓稱為？',
    options: ['大鼓（Kick / Bass Drum）', '小鼓（Snare）', '鈸（Cymbal）', '木魚'],
    correctIndex: 0,
    explanation: '大鼓以腳踏板擊打，搭配小鼓與銅鈸構成現代流行樂的核心節奏骨架。',
  },
  {
    id: 'mus_31',
    prompt: '「樂曲從頭反覆演奏」在簡譜與五線譜中常用的符號名稱是？',
    options: ['漸強記號', '滑音線', '連音線', '反覆記號'],
    correctIndex: 3,
    explanation: '雙豎線搭配兩點的「反覆記號」指示演奏者回到對應段落重奏。',
  },
  {
    id: 'mus_32',
    prompt: '創作《天鵝湖》、《胡桃鉗》等著名芭蕾舞劇配樂的俄羅斯作曲家是？',
    options: ['普羅高菲夫', '拉威爾', '柴可夫斯基', '布拉姆斯'],
    correctIndex: 2,
    explanation: '柴可夫斯基旋律優美戲劇性十足，被譽為芭蕾音樂巨匠。',
  },
  {
    id: 'mus_33',
    prompt: '傳統中國「五聲音階」不包含哪兩個現代七聲音階中的唱名？',
    options: ['Do、Sol', 'Fa、Si', 'Re、La', 'Mi、Sol'],
    correctIndex: 1,
    explanation: '宮商角徵羽對應 Do、Re、Mi、Sol、La，少了 Fa（4）與 Si（7）。',
  },
  {
    id: 'mus_34',
    prompt: '著名鋼琴名曲《月光奏鳴曲》的作曲家是哪一位？',
    options: ['貝多芬', '莫札特', '蕭邦', '李斯特'],
    correctIndex: 0,
    explanation: '貝多芬第 14 號鋼琴奏鳴曲因其寧靜如月光的開頭樂章而得名《月光》。',
  },
  {
    id: 'mus_35',
    prompt: '在西洋管弦樂團中，唯一透過「伸縮拉管」改變音高的銅管樂器是？',
    options: ['圓號（法國號）', '小號', '低音號', '長號（伸縮喇叭）'],
    correctIndex: 3,
    explanation: '長號不靠按鍵而靠滑動拉管調節管長，因此能吹出極滑順的滑音效果。',
  },
  {
    id: 'mus_36',
    prompt: '流行音樂中常說的「副歌」英文稱為什麼？',
    options: ['Verse', 'Intro', 'Chorus', 'Outro'],
    correctIndex: 2,
    explanation: 'Chorus 通常是最洗腦、重複度最高的核心段落；Verse 則是主歌。',
  },
  {
    id: 'mus_37',
    prompt: '黑膠唱片最常見的 12 吋專輯標準轉速通常是每分鐘幾轉（RPM）？',
    options: ['16⅔ RPM', '33⅓ RPM', '60 RPM', '120 RPM'],
    correctIndex: 1,
    explanation: 'LP 長時間播放專輯多為 33⅓ RPM，7 吋單曲盤則常見 45 RPM。',
  },
  {
    id: 'mus_38',
    prompt: '哪一位被尊稱為「音樂之父」的德國巴洛克作曲家創作了《平均律鋼琴曲集》？',
    options: ['巴哈', '韓德爾', '海頓', '貝多芬'],
    correctIndex: 0,
    explanation: '約翰・塞巴斯蒂安・巴哈對復調音樂與對位法影響極深，被譽為音樂之父。',
  },
  {
    id: 'mus_39',
    prompt: '下列哪一種唱法是利用「胸腔與口腔共鳴」發出比假音更厚實有力的聲音？',
    options: ['氣音', '耳語', '哨音', '真音（實音）'],
    correctIndex: 3,
    explanation: '真音（Modal voice）聲帶閉合較完整，音量與共鳴感較假音更扎實。',
  },
  {
    id: 'mus_40',
    prompt: '樂譜上的「crescendo（cresc.）」或「＜」符號代表什麼意思？',
    options: ['漸快', '漸弱', '漸強', '反覆'],
    correctIndex: 2,
    explanation: 'crescendo 表示音量由小逐漸變大；相反的 decrescendo（＞）為漸弱。',
  },
  {
    id: 'mus_41',
    prompt: '流行歌曲製作中負責設計節奏、鼓點與樂器配置的角色稱作？',
    options: ['燈光師', '編曲人', '票務', '經紀人'],
    correctIndex: 1,
    explanation: '編曲人（Arranger）決定一首歌要使用哪些樂器、氛圍與段落起伏。',
  },
  {
    id: 'mus_42',
    prompt: '著名的《大黃蜂的飛行》最初是以哪一種樂器作為快速主奏的經典版本聞名？',
    options: ['長笛與小提琴（管弦樂）', '定音鼓', '三角鐵', '木魚'],
    correctIndex: 0,
    explanation: '這首樂曲改編自林姆斯基-高沙可夫的歌劇，後來也有鋼琴、吉他等超快炫技版本。',
  },
  {
    id: 'mus_43',
    prompt: '標準「CD 音質」的取樣率（Sample Rate）是多少 kHz？',
    options: ['22.05 kHz', '192 kHz', '64.0 kHz', '44.1 kHz'],
    correctIndex: 3,
    explanation: '16-bit / 44.1 kHz 能涵蓋人耳聽覺範圍（約 20 Hz–20 kHz），成為 CD 標準。',
  },
  {
    id: 'mus_44',
    prompt: '下列哪一種傳統台灣／華語樂器屬於「拉弦樂器」？',
    options: ['琵琶', '古箏', '二胡', '嗩吶'],
    correctIndex: 2,
    explanation: '二胡使用馬尾弓摩擦兩條弦發聲；琵琶、古箏為彈撥樂器，嗩吶為吹管樂器。',
  },
  {
    id: 'mus_45',
    prompt: '指揮家右手握著指揮棒最主要的工作通常是什麼？',
    options: ['打擊樂器', '打拍子與控制速度', '翻閱觀眾手冊', '調整燈光'],
    correctIndex: 1,
    explanation: '一般而言右手負責清晰提示拍點與速度，左手輔助表情、強弱與聲部進入。',
  },
  {
    id: 'mus_46',
    prompt: '把吉他所有空弦同時輕輕移到「較高音域」通常會夾上什麼配件？',
    options: ['移調夾（Capo）', '節拍器', '減音墊', '弱音器'],
    correctIndex: 0,
    explanation: '移調夾夾在琴頸某個琴格後，能讓吉他手用熟悉的開放和弦指法輕鬆轉調。',
  },
  {
    id: 'mus_47',
    prompt: '在一個八度內，只彈奏鋼琴的「黑鍵」會自然形成哪一種音階？',
    options: ['大調音階', '小調音階', '半音階', '五聲音階'],
    correctIndex: 3,
    explanation: '五個黑鍵彼此排列剛好符合中國與民謠常見的五聲音階，隨便按都很好聽！',
  },
  {
    id: 'mus_48',
    prompt: '美國流行音樂史上的「流行樂之王（King of Pop）」是哪一位傳奇歌手？',
    options: ['艾維斯・普里斯萊', '法蘭克・辛納屈', '麥可・傑克森', '史提夫・汪達'],
    correctIndex: 2,
    explanation: '麥可・傑克森以《Thriller》、《Billie Jean》及月球漫步舞步風靡全球。',
  },
  {
    id: 'mus_49',
    prompt: '一般而言，「混音（Mixing）」與「母帶後期（Mastering）」在音樂製作中的主要目的是？',
    options: [
      '替歌曲拍攝 MV',
      '平衡各音軌音量與空間感，讓成品在各種裝置上好聽',
      '設計專輯封面',
      '決定演唱會座位',
    ],
    correctIndex: 1,
    explanation: '混音負責讓每個樂器與人聲和諧清楚，母帶處理則統一整體響度與音色質感。',
  },
  {
    id: 'mus_50',
    prompt: '鋼琴中位於「最右邊」的那個踏板稱為什麼？',
    options: ['延長音（延音）踏板', '弱音踏板', '選擇踏板', '轉調踏板'],
    correctIndex: 0,
    explanation: '右邊的延音踏板（Damper / Sustain Pedal）踩下後會讓琴弦持續共鳴不立刻消音。',
  },
];

const ELEMENTARY_QUESTIONS: QuizQuestion[] = [
  // 國語（10 題）
  {
    id: 'ele_1',
    prompt: '【國語】「畫蛇添足」這個成語通常用來比喻什麼？',
    options: [
      '畫畫技巧非常好',
      '做多餘的事反而弄巧成拙',
      '做事很有耐心',
      '對朋友非常大方',
    ],
    correctIndex: 1,
    explanation: '楚人比賽畫蛇，先畫完卻多畫了腳，結果失去了酒，比喻多此一舉反誤事。',
  },
  {
    id: 'ele_2',
    prompt: '【國語】唐詩「白日依山盡，黃河入海流」出自哪一首詩？',
    options: ['《登鸛雀樓》', '《靜夜思》', '《春曉》', '《楓橋夜泊》'],
    correctIndex: 0,
    explanation: '這是王之渙的《登鸛雀樓》，後兩句是「欲窮千里目，更上一層樓」。',
  },
  {
    id: 'ele_3',
    prompt: '【國語】下列哪一個成語的字形完全正確？',
    options: ['按步就班', '再接再勵', '迫不急待', '一網打盡'],
    correctIndex: 3,
    explanation: '「一網打盡」字形正確；其餘應為「再接再厲」、「迫不及待」、「按部就班」。',
  },
  {
    id: 'ele_4',
    prompt: '【國語】「太陽像一顆大火球掛在天上」使用了哪一種修辭法？',
    options: ['倒裝', '排比', '譬喻', '設問'],
    correctIndex: 2,
    explanation: '用「像」把太陽比喻為大火球，是典型的明喻（譬喻修辭）。',
  },
  {
    id: 'ele_5',
    prompt: '【國語】寫信或文章時，需要列出「書名或篇名」應該使用哪一種標點符號？',
    options: ['驚嘆號 ！', '書名號 《 》', '問號 ？', '頓號 、'],
    correctIndex: 1,
    explanation: '書名、報刊名與篇名在直書用波浪線或橫書用《 》表示。',
  },
  {
    id: 'ele_6',
    prompt: '【國語】「床前明月光，疑是地上霜」的作者是哪一位詩人？',
    options: ['李白', '杜甫', '白居易', '王維'],
    correctIndex: 0,
    explanation: '《靜夜思》是「詩仙」李白的經典五言絕句。',
  },
  {
    id: 'ele_7',
    prompt: '【國語】下列哪一個詞語的「相反詞」配對是正確的？',
    options: ['安靜 ⇄ 寧靜', '乾淨 ⇄ 整潔', '快樂 ⇄ 開心', '勇敢 ⇄ 膽怯'],
    correctIndex: 3,
    explanation: '勇敢與膽怯意思相反；其餘三組皆為相似詞。',
  },
  {
    id: 'ele_8',
    prompt: '【國語】「守株待兔」這個成語提醒我們做人應該怎麼樣？',
    options: ['遇到兔子一定要養牠', '每天都要去種樹', '不要存僥倖心態坐享其成', '只要睡覺就會成功'],
    correctIndex: 2,
    explanation: '農夫撿到一次撞死在樹樁的兔子就荒廢農務天天等，比喻死守經驗不努力。',
  },
  {
    id: 'ele_9',
    prompt: '【國語】下列哪一個字屬於「象形字」？',
    options: ['明', '日', '河', '休'],
    correctIndex: 1,
    explanation: '「日」字最初描繪太陽圓形輪廓，是象形字；「明」「休」為會意字，「河」為形聲字。',
  },
  {
    id: 'ele_10',
    prompt: '【國語】成語「井底之蛙」是用來形容什麼樣的人？',
    options: ['見識淺薄、眼光狹窄的人', '游泳很快的人', '喜歡唱歌的人', '非常善良的人'],
    correctIndex: 0,
    explanation: '青蛙只看見井口那麼大的天空，用來比喻見識有限卻自以為是的人。',
  },

  // 數學（12 題）
  {
    id: 'ele_11',
    prompt: '【數學】一個三角形的三個內角加起來一定是幾度？',
    options: ['90 度', '120 度', '360 度', '180 度'],
    correctIndex: 3,
    explanation: '無論銳角、直角或鈍角三角形，三個內角總和恆為 180 度。',
  },
  {
    id: 'ele_12',
    prompt: '【數學】計算：12 + 8 × 5 = ？',
    options: ['100', '60', '52', '45'],
    correctIndex: 2,
    explanation: '四則運算要先乘除後加減：8 × 5 = 40，再加 12 等於 52。',
  },
  {
    id: 'ele_13',
    prompt: '【數學】一個邊長為 6 公分的正方形，它的周長是多少公分？',
    options: ['12 公分', '24 公分', '36 公分', '18 公分'],
    correctIndex: 1,
    explanation: '正方形四邊等長，周長 = 6 × 4 = 24 公分（面積才是 36 平方公分）。',
  },
  {
    id: 'ele_14',
    prompt: '【數學】1 公里等於多少公尺？',
    options: ['1,000 公尺', '100 公尺', '10 公尺', '10,000 公尺'],
    correctIndex: 0,
    explanation: '1 公里（km）= 1,000 公尺（m）；1 公尺 = 100 公分（cm）。',
  },
  {
    id: 'ele_15',
    prompt: '【數學】下列哪一個數字是「質數」？',
    options: ['1', '9', '15', '17'],
    correctIndex: 3,
    explanation: '質數是大於 1 且只有 1 與自己兩個因數的整數，17 是質數。',
  },
  {
    id: 'ele_16',
    prompt: '【數學】將分數 3/4 換算成小數是多少？',
    options: ['0.25', '0.5', '0.75', '0.8'],
    correctIndex: 2,
    explanation: '3 ÷ 4 = 0.75，也就是 75%。',
  },
  {
    id: 'ele_17',
    prompt: '【數學】平行四邊形的底是 10 公分、高是 5 公分，它的面積是多少平方公分？',
    options: ['15', '50', '30', '25'],
    correctIndex: 1,
    explanation: '平行四邊形面積 = 底 × 高 = 10 × 5 = 50 平方公分。',
  },
  {
    id: 'ele_18',
    prompt: '【數學】一個底 8 公分、高 6 公分的三角形，面積是多少平方公分？',
    options: ['24', '14', '28', '48'],
    correctIndex: 0,
    explanation: '三角形面積 = 底 × 高 ÷ 2 = 8 × 6 ÷ 2 = 24 平方公分。',
  },
  {
    id: 'ele_19',
    prompt: '【數學】時鐘上「分針」走完一大格（例如從 12 走到 1）代表經過幾分鐘？',
    options: ['1 分鐘', '15 分鐘', '10 分鐘', '5 分鐘'],
    correctIndex: 3,
    explanation: '鐘面共 12 大格代表 60 分鐘，所以 1 大格是 5 分鐘。',
  },
  {
    id: 'ele_20',
    prompt: '【數學】1 公斤等於幾公克？',
    options: ['100 公克', '500 公克', '1,000 公克', '1,500 公克'],
    correctIndex: 2,
    explanation: '1 公斤（kg）= 1,000 公克（g）；台灣傳統 1 台斤則等於 600 公克。',
  },
  {
    id: 'ele_21',
    prompt: '【數學】計算：1/2 + 1/4 = ？',
    options: ['1/6', '3/4', '2/6', '1'],
    correctIndex: 1,
    explanation: '先通分：1/2 = 2/4，再加上 1/4 等於 3/4。',
  },
  {
    id: 'ele_22',
    prompt: '【數學】「直徑」與「半徑」的關係是什麼？',
    options: [
      '直徑是半徑的 2 倍',
      '半徑是直徑的 2 倍',
      '直徑等於半徑加 1',
      '兩者沒有固定關係',
    ],
    correctIndex: 0,
    explanation: '直徑通過圓心連接圓周兩點，長度剛好等於 2 × 半徑。',
  },

  // 自然（10 題）
  {
    id: 'ele_23',
    prompt: '【自然】綠色植物進行光合作用時，主要是吸收哪一種氣體並釋放氧氣？',
    options: ['氮氣', '氧氣', '氫氣', '二氧化碳'],
    correctIndex: 3,
    explanation: '植物在陽光照射下會利用水與二氧化碳製造養分，同時釋放出氧氣。',
  },
  {
    id: 'ele_24',
    prompt: '【自然】磁鐵上磁力最強的兩個部位，我們分別稱為什麼極？',
    options: ['左極與右極', '正極與負極', 'N 極與 S 極', '上極與下極'],
    correctIndex: 2,
    explanation: '磁鐵具有 N（北）極與 S（南）極，同極相斥、異極相吸。',
  },
  {
    id: 'ele_25',
    prompt: '【自然】下列哪一種物質在「一般狀態」下屬於容易導電的導體？',
    options: ['橡皮擦', '銅線', '木筷子', '塑膠尺'],
    correctIndex: 1,
    explanation: '金屬（如銅、鐵、鋁）是優良導體；塑膠、橡膠與乾燥木頭多為絕緣體。',
  },
  {
    id: 'ele_26',
    prompt: '【自然】昆蟲的成蟲身體結構特徵，除了頭、胸、腹三部分外，還有幾隻腳？',
    options: ['6 隻腳', '4 隻腳', '8 隻腳', '10 隻腳'],
    correctIndex: 0,
    explanation: '昆蟲成蟲有 3 對（共 6 隻）腳長在胸部；蜘蛛有 8 隻腳，不屬於昆蟲。',
  },
  {
    id: 'ele_27',
    prompt: '【自然】地球「自轉」一圈大約需要多久，並造成白天與黑夜交替？',
    options: ['12 小時', '365 天（一年）', '30 天（一個月）', '24 小時（一天）'],
    correctIndex: 3,
    explanation: '地球自轉一圈約 24 小時產生晝夜交替；公轉繞太陽一圈約 365 天產生四季。',
  },
  {
    id: 'ele_28',
    prompt: '【自然】水從液態受熱變成水蒸氣的過程稱為什麼？',
    options: ['凝固', '熔化', '蒸發／汽化', '凝結'],
    correctIndex: 2,
    explanation: '液態變氣態稱為蒸發或汽化；水蒸氣遇冷變回小水滴則稱為凝結。',
  },
  {
    id: 'ele_29',
    prompt: '【自然】下列哪一種動物是靠「胎生」方式繁殖後代的？',
    options: ['青蛙', '貓咪', '蝴蝶', '公雞'],
    correctIndex: 1,
    explanation: '多數哺乳動物（如貓、狗、人類、鯨魚）為胎生；鳥類、兩棲類與昆蟲多為卵生。',
  },
  {
    id: 'ele_30',
    prompt: '【自然】月亮本身不會發光，我們之所以能看見月光，是因為反射了誰的光？',
    options: ['太陽', '北極星', '地球', '金星'],
    correctIndex: 0,
    explanation: '月球表面反射太陽光到地球上，因日地月相對位置變化產生月相盈虧。',
  },
  {
    id: 'ele_31',
    prompt: '【自然】用一般的「雙凸透鏡（放大鏡）」在太陽下聚焦光線，焦點處會發生什麼現象？',
    options: ['結冰變冷', '光線全部停止', '變出彩虹消失', '溫度升高並發亮'],
    correctIndex: 3,
    explanation: '凸透鏡有會聚光線的作用，能將太陽光集中成明亮且高溫的光點。',
  },
  {
    id: 'ele_32',
    prompt: '【自然】植物的根、莖、葉、花、果實、種子中，主要負責「吸收水分與礦物質」的是？',
    options: ['花瓣', '果皮', '根部', '葉脈'],
    correctIndex: 2,
    explanation: '根毛能牢牢抓緊土壤並吸收水分和礦物質，再由莖部輸送到葉子。',
  },

  // 社會（10 題）
  {
    id: 'ele_33',
    prompt: '【社會】台灣哪一條河川是全長最長的河川？',
    options: ['淡水河', '濁水溪', '高屏溪', '大甲溪'],
    correctIndex: 1,
    explanation: '濁水溪全長約 186 公里，是台灣最長的河流；高屏溪則是流域面積最大。',
  },
  {
    id: 'ele_34',
    prompt: '【社會】「北回歸線」通過台灣哪幾個代表性地區？',
    options: ['嘉義與花蓮', '台北與宜蘭', '台中與台東', '高雄與屏東'],
    correctIndex: 0,
    explanation: '北回歸線（北緯 23.5 度）橫貫台灣中南部，嘉義水上與花蓮瑞穗都有標誌碑。',
  },
  {
    id: 'ele_35',
    prompt: '【社會】台灣傳統「端午節」是農曆的哪一天？',
    options: ['正月初一', '八月十五', '七月初七', '五月初五'],
    correctIndex: 3,
    explanation: '農曆五月五日是端午節，常見習俗有吃粽子、划龍舟、掛香包與立蛋。',
  },
  {
    id: 'ele_36',
    prompt: '【社會】在地圖上如果沒有特別標註方向標，慣例上「上方」代表哪一個方位？',
    options: ['東方', '南方', '北方', '西方'],
    correctIndex: 2,
    explanation: '地圖閱讀口訣「上北、下南、左西、右東」，除非另有箭頭標示。',
  },
  {
    id: 'ele_37',
    prompt: '【社會】下列哪一個縣市位於台灣的「東部」？',
    options: ['苗栗縣', '台東縣', '彰化縣', '雲林縣'],
    correctIndex: 1,
    explanation: '台灣東部通常指花蓮縣與台東縣（或含宜蘭縣），面向太平洋。',
  },
  {
    id: 'ele_38',
    prompt: '【社會】台灣目前有幾個「直轄市」（俗稱六都）？',
    options: ['6 個', '5 個', '4 個', '7 個'],
    correctIndex: 0,
    explanation: '六都為台北市、新北市、桃園市、台中市、台南市與高雄市。',
  },
  {
    id: 'ele_39',
    prompt: '【社會】農曆「八月十五日」是哪一個與家人團圓賞月的傳統節日？',
    options: ['元宵節', '清明節', '重陽節', '中秋節'],
    correctIndex: 3,
    explanation: '中秋節在農曆八月十五，常見習俗有賞月、吃月餅、剝柚子與烤肉。',
  },
  {
    id: 'ele_40',
    prompt: '【社會】台灣最早開發且保存豐富古蹟、被稱為「府城」的是哪一座城市？',
    options: ['桃園市', '基隆市', '台南市', '新竹市'],
    correctIndex: 2,
    explanation: '台南擁有赤崁樓、安平古堡與孔廟等古蹟，是台灣歷史文化古都。',
  },
  {
    id: 'ele_41',
    prompt: '【社會】下列哪一種緊急情況應該撥打台灣消防局與救護專線電話「119」？',
    options: ['詢問天氣預報', '發生火災或需要救護車', '查詢公車到站', '繳交電費'],
    correctIndex: 1,
    explanation: '119 是消防與緊急救護專線，110 則是報警專線，切勿隨意撥打佔線。',
  },
  {
    id: 'ele_42',
    prompt: '【社會】荷蘭人當年曾在台灣南部興建的「熱蘭遮城」現在稱為什麼古蹟？',
    options: ['安平古堡', '淡水紅毛城', '億載金城', '打狗領事館'],
    correctIndex: 0,
    explanation: '熱蘭遮城位於今日台南安平，即著名的安平古堡前身。',
  },

  // 英語（8 題）
  {
    id: 'ele_43',
    prompt: '【英語】下列哪一個英文單字的意思是「蘋果」？',
    options: ['Banana', 'Grape', 'Orange', 'Apple'],
    correctIndex: 3,
    explanation: 'Apple 是蘋果；Banana 是香蕉，Orange 是柳橙，Grape 是葡萄。',
  },
  {
    id: 'ele_44',
    prompt: '【英語】句子「She ____ a student.」空格中應該填入哪一個 be 動詞？',
    options: ['am', 'are', 'is', 'be'],
    correctIndex: 2,
    explanation: '第三人稱單數主詞（he / she / it）搭配的現在式 be 動詞是 is。',
  },
  {
    id: 'ele_45',
    prompt: '【英語】英文星期「Wednesday」代表星期幾？',
    options: ['星期二', '星期三', '星期四', '星期五'],
    correctIndex: 1,
    explanation: 'Monday 一、Tuesday 二、Wednesday 三、Thursday 四、Friday 五。',
  },
  {
    id: 'ele_46',
    prompt: '【英語】英文「Library」是哪一個地方？',
    options: ['圖書館', '醫院', '超市', '體育館'],
    correctIndex: 0,
    explanation: 'Library 是圖書館；Bookstore 才是書店。',
  },
  {
    id: 'ele_47',
    prompt: '【英語】英文單字「book」的複數形通常是哪一個？',
    options: ['bookes', 'book', 'bookies', 'books'],
    correctIndex: 3,
    explanation: '大多數可數名詞變複數時只要在字尾加上 -s。',
  },
  {
    id: 'ele_48',
    prompt: '【英語】如果有人對你說「Thank you!」，下列哪一個回應最禮貌？',
    options: ['I am sorry.', 'Goodbye.', 'You are welcome.', 'See you.'],
    correctIndex: 2,
    explanation: 'You are welcome. 意為「不客氣」，是最標準又友善的回應。',
  },
  {
    id: 'ele_49',
    prompt: '【英語】英文顏色單字「Purple」是什麼顏色？',
    options: ['綠色', '紫色', '黃色', '灰色'],
    correctIndex: 1,
    explanation: 'Purple 是紫色；Green 綠、Yellow 黃、Gray 灰。',
  },
  {
    id: 'ele_50',
    prompt: '【英語】英文月份「October」代表幾月？',
    options: ['10 月', '9 月', '8 月', '11 月'],
    correctIndex: 0,
    explanation: 'October 是 10 月（萬聖節就在 10 月 31 日）。',
  },
];

export const BUILTIN_QUESTION_BANKS: QuestionBank[] = [
  {
    id: 'general',
    name: '常識',
    icon: '🧠',
    description: '地理、自然、生活與世界冷知識（50 題）',
    questions: GENERAL_QUESTIONS,
  },
  {
    id: 'anime',
    name: '動漫',
    icon: '⚡',
    description: '經典少年漫、熱血名作與吉卜力（50 題）',
    questions: ANIME_QUESTIONS,
  },
  {
    id: 'music',
    name: '音樂',
    icon: '🎵',
    description: '樂理基礎、樂器知識與流行古典（50 題）',
    questions: MUSIC_QUESTIONS,
  },
  {
    id: 'elementary',
    name: '小學',
    icon: '🎒',
    description: '國語、數學、自然、社會與英語常考題（50 題）',
    questions: ELEMENTARY_QUESTIONS,
  },
  {
    id: 'brand',
    name: '品牌',
    icon: '🏷️',
    description: '全球與台灣經典品牌、標誌、標語與冷知識（50 題）',
    questions: BRAND_QUESTIONS,
  },
  {
    id: 'meme',
    name: '迷因',
    icon: '🤣',
    description: '爆紅迷因梗圖、流行語與網路名場面（50 題）',
    questions: MEME_QUESTIONS,
  },
  {
    id: 'gaming',
    name: '遊戲',
    icon: '🎮',
    description: '主機神作、電競、獨立遊戲與經典角色（50 題）',
    questions: GAMING_QUESTIONS,
  },
  {
    id: 'tw-drama',
    name: '影視台劇',
    icon: '📺',
    description: '經典偶像劇、金鐘神劇與台灣人氣電影（50 題）',
    questions: TW_DRAMA_QUESTIONS,
  },
  {
    id: 'hk-drama',
    name: '影視港劇',
    icon: '🎬',
    description: '經典港片、周星馳名作與 TVB 傳奇港劇（50 題）',
    questions: HK_DRAMA_QUESTIONS,
  },
];

export function cloneQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  return questions.map((q) => ({
    ...q,
    options: [...q.options] as [string, string, string, string],
  }));
}

export function loadCustomQuestions(): QuizQuestion[] {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (q): q is QuizQuestion =>
        q &&
        typeof q.id === 'string' &&
        typeof q.prompt === 'string' &&
        Array.isArray(q.options) &&
        q.options.length === 4
    );
  } catch {
    return [];
  }
}

export function saveCustomQuestions(questions: QuizQuestion[]) {
  try {
    localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(questions));
  } catch {
    // ignore storage quota errors
  }
}

export function shuffleQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  const copy = cloneQuestions(questions);
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getAllQuestionBanks(customQuestions?: QuizQuestion[]): QuestionBank[] {
  void customQuestions;
  const mixedQuestions = BUILTIN_QUESTION_BANKS.flatMap((b) => cloneQuestions(b.questions));

  return [
    ...BUILTIN_QUESTION_BANKS,
    {
      id: MIXED_BANK_ID,
      name: '綜合隨機',
      icon: '🎲',
      description: `混合${BUILTIN_QUESTION_BANKS.map((b) => b.name).join('、')}全部題目隨機出題`,
      questions: mixedQuestions,
    },
  ];
}

export function getBankById(bankId: string, customQuestions?: QuizQuestion[]): QuestionBank {
  const banks = getAllQuestionBanks(customQuestions);
  return banks.find((b) => b.id === bankId) || banks[0];
}

export function buildBankQuestions(bankId: string, customQuestions?: QuizQuestion[]): QuizQuestion[] {
  const bank = getBankById(bankId, customQuestions);
  if (bankId === MIXED_BANK_ID) {
    return shuffleQuestions(bank.questions);
  }
  if (bank.questions.length > 0) {
    return cloneQuestions(bank.questions);
  }
  // Fallback to default bank if custom bank has not been created yet
  return cloneQuestions(BUILTIN_QUESTION_BANKS[0].questions);
}

const BUILTIN_QUESTION_MAP = new Map<string, QuizQuestion>(
  BUILTIN_QUESTION_BANKS.flatMap((b) => b.questions.map((q) => [q.id, q] as const))
);

export function shuffleIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids));
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return unique;
}

export const SECRET_BANK_ID = 'secret';
export const PCSH_BANK_ID = 'pcsh';
export const PCSH_BANK_NAME = '板橋高中';
export const PCSH_BANK_ICON = '🏫';

export function buildPcshBank(questions?: QuizQuestion[] | null): QuestionBank | null {
  if (!questions || questions.length === 0) return null;
  return {
    id: PCSH_BANK_ID,
    name: PCSH_BANK_NAME,
    icon: PCSH_BANK_ICON,
    description: `${PCSH_BANK_NAME}精選題庫（${questions.length} 題）`,
    questions: cloneQuestions(questions),
  };
}

export function getSelectableBuiltinBanks(extraBanks?: QuestionBank[]): QuestionBank[] {
  if (!extraBanks || extraBanks.length === 0) return BUILTIN_QUESTION_BANKS;
  return [...BUILTIN_QUESTION_BANKS, ...extraBanks.filter((b) => b.questions.length > 0)];
}

export function resolveSelectedBankIds(
  settings: {
    bankId?: string;
    bankIds?: string[];
  },
  extraBanks?: QuestionBank[]
): string[] {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const validIds = new Set(allBanks.map((b) => b.id));
  if (Array.isArray(settings.bankIds) && settings.bankIds.length > 0) {
    const filtered = Array.from(
      new Set(settings.bankIds.filter((id) => validIds.has(id)))
    );
    if (filtered.length > 0) return filtered;
  }
  if (settings.bankId === MIXED_BANK_ID) {
    return allBanks.map((b) => b.id);
  }
  if (settings.bankId && validIds.has(settings.bankId)) {
    return [settings.bankId];
  }
  return [DEFAULT_BANK_ID];
}

export function formatSelectedBankNames(
  bankIds: string[],
  extraBanks?: QuestionBank[]
): string {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const valid = allBanks.filter((b) => bankIds.includes(b.id));
  if (valid.length === 0) return allBanks[0].name;
  if (valid.length === allBanks.length) {
    return `全部題庫（${valid.length}）`;
  }
  return valid.map((b) => b.name).join(' + ');
}

export function countAvailableQuestions(
  bankIds: string[],
  includeSecretCount = 0,
  extraBanks?: QuestionBank[]
): number {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const set = new Set(bankIds);
  let count = 0;
  for (const b of allBanks) {
    if (set.has(b.id)) count += b.questions.length;
  }
  return count + Math.max(0, includeSecretCount);
}

/**
 * Draw question IDs across multiple selected banks (including optional dynamic shared banks
 * like 板橋高中). When secretQuestions are provided separately, ALL of them are prioritized
 * into the draw first and remaining slots are filled randomly from the selected banks.
 */
export function buildMultiBankQuestionIds(
  bankIds: string[],
  secretQuestions?: QuizQuestion[] | null,
  totalLimit?: number,
  extraBanks?: QuestionBank[]
): string[] {
  const allBanks = getSelectableBuiltinBanks(extraBanks);
  const validBankIds = new Set(bankIds);
  const poolIds = shuffleIds(
    allBanks
      .filter((b) => validBankIds.has(b.id))
      .flatMap((b) => b.questions.map((q) => q.id))
  );
  const secretList =
    secretQuestions && secretQuestions.length > 0
      ? shuffleIds(secretQuestions.map((q) => q.id))
      : [];

  if (secretList.length === 0) {
    return typeof totalLimit === 'number' && totalLimit > 0
      ? poolIds.slice(0, totalLimit)
      : poolIds;
  }

  const limit =
    typeof totalLimit === 'number' && totalLimit > 0
      ? totalLimit
      : secretList.length + poolIds.length;

  const chosenSecret = secretList.slice(0, limit);
  const remain = Math.max(0, limit - chosenSecret.length);
  const secretSet = new Set(chosenSecret);
  const fillFromPool = poolIds
    .filter((id) => !secretSet.has(id))
    .slice(0, remain);

  return shuffleIds([...chosenSecret, ...fillFromPool]);
}

export function buildBankQuestionIds(bankId: string, shuffle = false): string[] {
  if (bankId === MIXED_BANK_ID) {
    const all = BUILTIN_QUESTION_BANKS.flatMap((b) => b.questions);
    const list = shuffle ? shuffleQuestions(all) : all;
    return list.map((q) => q.id);
  }
  const bank = BUILTIN_QUESTION_BANKS.find((b) => b.id === bankId) || BUILTIN_QUESTION_BANKS[0];
  const list = shuffle ? shuffleQuestions(bank.questions) : bank.questions;
  return list.map((q) => q.id);
}

export function resolveQuestionById(
  questionId: string | undefined,
  customQuestions?: QuizQuestion[] | null
): QuizQuestion | null {
  if (!questionId) return null;
  if (customQuestions) {
    const custom = customQuestions.find((q) => q.id === questionId);
    if (custom) return custom;
  }
  const builtin = BUILTIN_QUESTION_MAP.get(questionId);
  if (builtin) return builtin;
  return null;
}

export function resolveQuestionsFromSettings(
  settings: {
    bankId?: string;
    bankIds?: string[];
    questionIds?: string[];
    questions?: QuizQuestion[];
  },
  customQuestions?: QuizQuestion[] | null
): QuizQuestion[] {
  // Custom bank loaded out-of-band from roomQuizzes/{code}
  if (settings.bankId === CUSTOM_BANK_ID) {
    if (customQuestions && customQuestions.length > 0) {
      return customQuestions;
    }
    if (settings.questions && settings.questions.length > 0) {
      return settings.questions;
    }
    return loadCustomQuestions();
  }

  // Built-in / mixed bank resolved purely from compact questionIds (zero text synced!)
  if (settings.questionIds && settings.questionIds.length > 0) {
    const resolved = settings.questionIds
      .map((id) => resolveQuestionById(id, customQuestions))
      .filter((q): q is QuizQuestion => Boolean(q));
    if (resolved.length > 0) return resolved;
  }

  // Legacy inline fallback
  if (settings.questions && settings.questions.length > 0) {
    return settings.questions;
  }

  const selectedIds = resolveSelectedBankIds(settings);
  return BUILTIN_QUESTION_BANKS.filter((b) => selectedIds.includes(b.id)).flatMap(
    (b) => cloneQuestions(b.questions)
  );
}
