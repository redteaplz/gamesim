import type { QuizQuestion } from './types';

export const DEFAULT_WEDDING_QUESTIONS: QuizQuestion[] = [
  {
    id: 'w1',
    prompt: '新郎與新娘第一次約會去的地方是哪裡？',
    options: ['電影院', '夜市吃小吃', '咖啡廳看書', '海邊看夕陽'],
    correctIndex: 1,
    explanation: '兩人第一頓約會就是在夜市大快朵頤，從臭豆腐吃到珍珠奶茶！',
  },
  {
    id: 'w2',
    prompt: '是誰先鼓起勇氣告白的？',
    options: ['新郎主動告白', '新娘直球告白', '朋友助攻湊合', '喝醉不小心說漏嘴'],
    correctIndex: 0,
    explanation: '新郎緊張了整個晚上，最後在送新娘回家的路上成功告白。',
  },
  {
    id: 'w3',
    prompt: '新娘平常最受不了的飲料是？',
    options: ['黑咖啡', '香菜檸檬汁', '無糖綠茶', '珍珠鮮奶'],
    correctIndex: 1,
    explanation: '新娘只要看到香菜就會自動退後三步！',
  },
  {
    id: 'w4',
    prompt: '兩個人吵架時，通常是誰先低頭求和？',
    options: ['新郎先撒嬌', '新娘先買宵夜', '猜拳決定', '石頭剪刀布沒用，一起睡一覺就好'],
    correctIndex: 0,
    explanation: '新郎的必殺技是「先倒杯水＋講冷笑話」，通常 5 分鐘內就破功。',
  },
  {
    id: 'w5',
    prompt: '新郎在求婚時準備了什麼驚喜？',
    options: ['快閃熱舞', '手工卡片與秘密旅行', '包下電影院', '把戒指藏在蛋糕裡'],
    correctIndex: 1,
    explanation: '新郎親手寫了滿滿三頁的卡片，在兩人都喜歡的海景民宿求婚成功！',
  },
  {
    id: 'w6',
    prompt: '他們兩人交往滿幾年決定攜手步入禮堂？',
    options: ['2 年', '3 年', '5 年', '7 年'],
    correctIndex: 2,
    explanation: '愛情長跑整整 5 年，一起走過無數春夏秋冬。',
  },
  {
    id: 'w7',
    prompt: '如果放假沒排行程，兩個人最常在家做什麼？',
    options: ['一起打電動', '瘋狂追劇配外送', '大掃除斷捨離', '各自補眠到下午三點'],
    correctIndex: 1,
    explanation: '追劇配鹹酥雞就是兩個人最幸福的週末儀式感。',
  },
  {
    id: 'w8',
    prompt: '兩人最想去蜜月旅行的夢幻目的地是？',
    options: ['日本北海道', '冰島看極光', '瑞士雪山', '馬爾地夫海島'],
    correctIndex: 1,
    explanation: '兩人約定好一定要一起親眼看到歐若拉極光！',
  },
  {
    id: 'w9',
    prompt: '家裡未來誰負責掌握財政大權與管錢？',
    options: ['新郎管帳', '新娘全權掌管', '各自管自己的', '成立共同基金記帳'],
    correctIndex: 1,
    explanation: '全場公認的最佳答案：聽某嘴，大富貴！',
  },
  {
    id: 'w10',
    prompt: '今天婚禮最想對所有賓客說的一句話是？',
    options: ['謝謝大家來見證我們的幸福！', '記得多吃一點不要客氣！', '祝福大家平安健康、幸福快樂！', '以上全部都是！'],
    correctIndex: 3,
    explanation: '感謝每一位到場的親友，因為有你們，今天更加圓滿！',
  },
];
