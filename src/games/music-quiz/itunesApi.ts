import { getTrackSignature } from './matching';
import type { MusicTrack, PresetPlaylistDef } from './types';

interface ItunesRawTrack {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  kind?: string;
}

interface ItunesSearchResponse {
  resultCount?: number;
  results?: ItunesRawTrack[];
}

const PRESET_CACHE_PREFIX = 'partyhub_music_preset_v3_';
const CUSTOM_PLAYLIST_KEY = 'partyhub_music_custom_v1';

export const DEFAULT_PLAYLIST_ID = 'mandopop';
export const CUSTOM_PLAYLIST_ID = 'custom';

export const PRESET_PLAYLISTS: PresetPlaylistDef[] = [
  {
    id: 'mandopop',
    name: '華語金曲',
    icon: '🎤',
    description: '精選 200 首周杰倫、五月天、林俊傑、告五人等 KTV 必唱經典',
    seedQueries: [
      { query: '周杰倫 晴天', aliases: ['晴天'] },
      { query: '周杰倫 告白氣球', aliases: ['告白氣球', '告白气球'] },
      { query: '周杰倫 七里香', aliases: ['七里香'] },
      { query: '周杰倫 稻香', aliases: ['稻香'] },
      { query: '周杰倫 簡單愛', aliases: ['簡單愛', '简单爱'] },
      { query: '周杰倫 青花瓷', aliases: ['青花瓷'] },
      { query: '周杰倫 夜曲', aliases: ['夜曲'] },
      { query: '周杰倫 擱淺', aliases: ['擱淺', '搁浅'] },
      { query: '周杰倫 楓', aliases: ['楓', '枫'] },
      { query: '周杰倫 彩虹', aliases: ['彩虹'] },
      { query: '周杰倫 髮如雪', aliases: ['髮如雪', '发如雪'] },
      { query: '周杰倫 說好的幸福呢', aliases: ['說好的幸福呢', '说好的幸福呢'] },
      { query: '周杰倫 不能說的秘密', aliases: ['不能說的秘密', '不能说的秘密'] },
      { query: '周杰倫 安靜', aliases: ['安靜', '安静'] },
      { query: '周杰倫 聽媽媽的話', aliases: ['聽媽媽的話', '听妈妈的话'] },
      { query: '周杰倫 珊瑚海', aliases: ['珊瑚海'] },
      { query: '周杰倫 龍捲風', aliases: ['龍捲風', '龙卷风'] },
      { query: '周杰倫 一路向北', aliases: ['一路向北'] },
      { query: '周杰倫 算什麼男人', aliases: ['算什麼男人', '算什么男人'] },
      { query: '周杰倫 最偉大的作品', aliases: ['最偉大的作品', '最伟大的作品'] },
      { query: '五月天 倔強', aliases: ['倔強', '倔强'] },
      { query: '五月天 突然好想你', aliases: ['突然好想你'] },
      { query: '五月天 知足', aliases: ['知足'] },
      { query: '五月天 溫柔', aliases: ['溫柔', '温柔'] },
      { query: '五月天 戀愛ing', aliases: ['戀愛ing', '恋爱ing', '戀愛ING'] },
      { query: '五月天 志明與春嬌', aliases: ['志明與春嬌', '志明与春娇'] },
      { query: '五月天 乾杯', aliases: ['乾杯', '干杯'] },
      { query: '五月天 我不願讓你一個人', aliases: ['我不願讓你一個人', '我不愿让你一个人'] },
      { query: '五月天 派對動物', aliases: ['派對動物', '派对动物'] },
      { query: '五月天 後來的我們', aliases: ['後來的我們', '后来的我们'] },
      { query: '五月天 你不是真正的快樂', aliases: ['你不是真正的快樂', '你不是真正的快乐'] },
      { query: '五月天 星空', aliases: ['星空'] },
      { query: '五月天 憨人', aliases: ['憨人'] },
      { query: '林俊傑 江南', aliases: ['江南'] },
      { query: '林俊傑 修煉愛情', aliases: ['修煉愛情', '修炼爱情'] },
      { query: '林俊傑 那些你很冒險的夢', aliases: ['那些你很冒險的夢', '那些你很冒险的梦'] },
      { query: '林俊傑 不為誰而作的歌', aliases: ['不為誰而作的歌', '不为谁而作的歌'] },
      { query: '林俊傑 可惜沒如果', aliases: ['可惜沒如果', '可惜没如果'] },
      { query: '林俊傑 背對背擁抱', aliases: ['背對背擁抱', '背对背拥抱'] },
      { query: '林俊傑 她說', aliases: ['她說', '她说'] },
      { query: '林俊傑 小酒窩', aliases: ['小酒窩', '小酒窝'] },
      { query: '林俊傑 一千年以後', aliases: ['一千年以後', '一千年以后'] },
      { query: '林俊傑 曹操', aliases: ['曹操'] },
      { query: '田馥甄 小幸運', aliases: ['小幸運', '小幸运'] },
      { query: '田馥甄 寂寞寂寞就好', aliases: ['寂寞寂寞就好'] },
      { query: '田馥甄 魔鬼中的天使', aliases: ['魔鬼中的天使'] },
      { query: '田馥甄 你就不要想起我', aliases: ['你就不要想起我'] },
      { query: '田馥甄 無人知曉', aliases: ['無人知曉', '无人知晓'] },
      { query: 'S.H.E 戀人未滿', aliases: ['戀人未滿', '恋人未满'] },
      { query: 'S.H.E 熱帶雨林', aliases: ['熱帶雨林', '热带雨林'] },
      { query: 'S.H.E 波斯貓', aliases: ['波斯貓', '波斯猫'] },
      { query: 'S.H.E Super Star', aliases: ['Super Star', 'super star'] },
      { query: 'S.H.E 中國話', aliases: ['中國話', '中国话'] },
      { query: '告五人 披星戴月的想你', aliases: ['披星戴月的想你'] },
      { query: '告五人 在這座城市遺失了你', aliases: ['在這座城市遺失了你', '在这座城市遗失了你'] },
      { query: '告五人 愛人錯過', aliases: ['愛人錯過', '爱人错过'] },
      { query: '告五人 好不容易', aliases: ['好不容易'] },
      { query: '告五人 帶我去找夜生活', aliases: ['帶我去找夜生活', '带我去找夜生活'] },
      { query: '盧廣仲 刻在我心底的名字', aliases: ['刻在我心底的名字'] },
      { query: '盧廣仲 魚仔', aliases: ['魚仔', '鱼仔'] },
      { query: '盧廣仲 幾分之幾', aliases: ['幾分之幾', '几分之几'] },
      { query: '盧廣仲 我愛你', aliases: ['我愛你', '我爱你'] },
      { query: '韋禮安 如果可以', aliases: ['如果可以'] },
      { query: '韋禮安 女孩', aliases: ['女孩'] },
      { query: '韋禮安 慢慢等', aliases: ['慢慢等'] },
      { query: '韋禮安 還是會', aliases: ['還是會', '还是会'] },
      { query: '周興哲 以後別做朋友', aliases: ['以後別做朋友', '以后别做朋友'] },
      { query: '周興哲 你好不好', aliases: ['你，好不好？', '你好不好'] },
      { query: '周興哲 怎麼了', aliases: ['怎麼了', '怎么了'] },
      { query: '周興哲 永不失聯的愛', aliases: ['永不失聯的愛', '永不失联的爱'] },
      { query: '蔡依林 說愛你', aliases: ['說愛你', '说爱你'] },
      { query: '蔡依林 倒帶', aliases: ['倒帶', '倒带'] },
      { query: '蔡依林 日不落', aliases: ['日不落'] },
      { query: '蔡依林 愛情三十六計', aliases: ['愛情三十六計', '爱情三十六计', '愛情36計'] },
      { query: '蔡依林 舞孃', aliases: ['舞孃', '舞娘'] },
      { query: '蔡依林 玫瑰少年', aliases: ['玫瑰少年'] },
      { query: '蔡依林 布拉格廣場', aliases: ['布拉格廣場', '布拉格广场'] },
      { query: '陳奕迅 十年', aliases: ['十年'] },
      { query: '陳奕迅 愛情轉移', aliases: ['愛情轉移', '爱情转移'] },
      { query: '陳奕迅 浮誇', aliases: ['浮誇', '浮夸'] },
      { query: '陳奕迅 K歌之王', aliases: ['K歌之王'] },
      { query: '陳奕迅 孤勇者', aliases: ['孤勇者'] },
      { query: '陳奕迅 因為愛情', aliases: ['因為愛情', '因为爱情'] },
      { query: '陳奕迅 紅玫瑰', aliases: ['紅玫瑰', '红玫瑰'] },
      { query: '鄧紫棋 光年之外', aliases: ['光年之外'] },
      { query: '鄧紫棋 泡沫', aliases: ['泡沫'] },
      { query: '鄧紫棋 喜歡你', aliases: ['喜歡你', '喜欢你'] },
      { query: '鄧紫棋 句號', aliases: ['句號', '句号'] },
      { query: '鄧紫棋 來自天堂的魔鬼', aliases: ['來自天堂的魔鬼', '来自天堂的魔鬼'] },
      { query: '鄧紫棋 倒數', aliases: ['倒數', '倒数'] },
      { query: '張惠妹 聽海', aliases: ['聽海', '听海'] },
      { query: '張惠妹 記得', aliases: ['記得', '记得'] },
      { query: '張惠妹 解脫', aliases: ['解脫', '解脱'] },
      { query: '張惠妹 三天三夜', aliases: ['三天三夜'] },
      { query: '張惠妹 連名帶姓', aliases: ['連名帶姓', '连名带姓'] },
      { query: '張惠妹 剪愛', aliases: ['剪愛', '剪爱'] },
      { query: '孫燕姿 遇見', aliases: ['遇見', '遇见'] },
      { query: '孫燕姿 天黑黑', aliases: ['天黑黑'] },
      { query: '孫燕姿 我懷念的', aliases: ['我懷念的', '我怀念的'] },
      { query: '孫燕姿 綠光', aliases: ['綠光', '绿光'] },
      { query: '孫燕姿 開始懂了', aliases: ['開始懂了', '开始懂了'] },
      { query: '梁靜茹 勇氣', aliases: ['勇氣', '勇气'] },
      { query: '梁靜茹 可惜不是你', aliases: ['可惜不是你'] },
      { query: '梁靜茹 寧夏', aliases: ['寧夏', '宁夏'] },
      { query: '梁靜茹 情歌', aliases: ['情歌'] },
      { query: '梁靜茹 暖暖', aliases: ['暖暖'] },
      { query: '梁靜茹 分手快樂', aliases: ['分手快樂', '分手快乐'] },
      { query: '蘇打綠 小情歌', aliases: ['小情歌'] },
      { query: '蘇打綠 無與倫比的美麗', aliases: ['無與倫比的美麗', '无与伦比的美丽'] },
      { query: '蘇打綠 我好想你', aliases: ['我好想你'] },
      { query: '蘇打綠 頻率', aliases: ['頻率', '频率'] },
      { query: '茄子蛋 浪子回頭', aliases: ['浪子回頭', '浪子回头'] },
      { query: '茄子蛋 浪流連', aliases: ['浪流連', '浪流连'] },
      { query: '茄子蛋 愛情你比我想的閣較偉大', aliases: ['愛情你比我想的閣較偉大', '爱情你比我想的阁较伟大'] },
      { query: '瘦子E.SO 太陽', aliases: ['太陽', '太阳'] },
      { query: '瘦子E.SO 她沒在看我', aliases: ['她沒在看我', '她没在看我'] },
      { query: '王力宏 你不知道的事', aliases: ['你不知道的事'] },
      { query: '王力宏 唯一', aliases: ['唯一'] },
      { query: '王力宏 大城小愛', aliases: ['大城小愛', '大城小爱'] },
      { query: '王力宏 依然愛你', aliases: ['依然愛你', '依然爱你'] },
      { query: '蕭敬騰 王妃', aliases: ['王妃'] },
      { query: '蕭敬騰 只能想念你', aliases: ['只能想念你'] },
      { query: '蕭敬騰 阿飛的小蝴蝶', aliases: ['阿飛的小蝴蝶', '阿飞的小蝴蝶'] },
      { query: '李榮浩 模特', aliases: ['模特'] },
      { query: '李榮浩 李白', aliases: ['李白'] },
      { query: '李榮浩 年少有為', aliases: ['年少有為', '年少有为'] },
      { query: '李榮浩 烏梅子醬', aliases: ['烏梅子醬', '乌梅子酱'] },
      { query: 'A-Lin 有一種悲傷', aliases: ['有一種悲傷', '有一种悲伤'] },
      { query: 'A-Lin 失戀無罪', aliases: ['失戀無罪', '失恋无罪'] },
      { query: 'A-Lin 給我一個理由忘記', aliases: ['給我一個理由忘記', '给我一个理由忘记'] },
      { query: 'A-Lin 摯友', aliases: ['摯友', '挚友'] },
      { query: '王心凌 愛你', aliases: ['愛你', '爱你'] },
      { query: '王心凌 當你', aliases: ['當你', '当你'] },
      { query: '王心凌 睫毛彎彎', aliases: ['睫毛彎彎', '睫毛弯弯'] },
      { query: '楊丞琳 曖昧', aliases: ['曖昧', '暧昧'] },
      { query: '楊丞琳 雨愛', aliases: ['雨愛', '雨爱'] },
      { query: '楊丞琳 年輪說', aliases: ['年輪說', '年轮说'] },
      { query: '張韶涵 隱形的翅膀', aliases: ['隱形的翅膀', '隐形的翅膀'] },
      { query: '張韶涵 遺失的美好', aliases: ['遺失的美好', '遗失的美好'] },
      { query: '張韶涵 歐若拉', aliases: ['歐若拉', '欧若拉'] },
      { query: '林宥嘉 說謊', aliases: ['說謊', '说谎'] },
      { query: '林宥嘉 殘酷月光', aliases: ['殘酷月光', '残酷月光'] },
      { query: '林宥嘉 兜圈', aliases: ['兜圈'] },
      { query: '林宥嘉 浪費', aliases: ['浪費', '浪费'] },
      { query: '林宥嘉 神秘嘉賓', aliases: ['神秘嘉賓', '神秘嘉宾'] },
      { query: '徐佳瑩 身騎白馬', aliases: ['身騎白馬', '身骑白马'] },
      { query: '徐佳瑩 失落沙洲', aliases: ['失落沙洲'] },
      { query: '徐佳瑩 你敢不敢', aliases: ['你敢不敢'] },
      { query: '陳綺貞 旅行的意義', aliases: ['旅行的意義', '旅行的意义'] },
      { query: '陳綺貞 還是會寂寞', aliases: ['還是會寂寞', '还是会寂寞'] },
      { query: '伍佰 挪威的森林', aliases: ['挪威的森林'] },
      { query: '伍佰 浪人情歌', aliases: ['浪人情歌'] },
      { query: '伍佰 Last Dance', aliases: ['Last Dance', 'last dance'] },
      { query: '伍佰 愛情限時批', aliases: ['愛情限時批', '爱情限时批'] },
      { query: '張震嶽 愛我別走', aliases: ['愛我別走', '爱我别走'] },
      { query: '張震嶽 思念是一種病', aliases: ['思念是一種病', '思念是一种病'] },
      { query: '張震嶽 再見', aliases: ['再見', '再见'] },
      { query: '動力火車 忠孝東路走九遍', aliases: ['忠孝東路走九遍', '忠孝东路走九遍'] },
      { query: '動力火車 我很好騙', aliases: ['我很好騙', '我很好骗'] },
      { query: '動力火車 當', aliases: ['當', '当'] },
      { query: '動力火車 無情的情書', aliases: ['無情的情書', '无情的情书'] },
      { query: '八三夭 想見你想見你想見你', aliases: ['想見你想見你想見你', '想见你想见你想见你'] },
      { query: '八三夭 東區東區', aliases: ['東區東區', '东区东区'] },
      { query: '草東沒有派對 大風吹', aliases: ['大風吹', '大风吹'] },
      { query: '草東沒有派對 山海', aliases: ['山海'] },
      { query: '理想混蛋 不是因為天氣晴朗才愛你', aliases: ['不是因為天氣晴朗才愛你', '不是因为天气晴朗才爱你'] },
      { query: '理想混蛋 行星', aliases: ['行星'] },
      { query: '丁噹 我愛他', aliases: ['我愛他', '我爱他'] },
      { query: '丁噹 猜不透', aliases: ['猜不透'] },
      { query: '張信哲 愛如潮水', aliases: ['愛如潮水', '爱如潮水'] },
      { query: '張信哲 過火', aliases: ['過火', '过火'] },
      { query: '陶喆 愛很簡單', aliases: ['愛很簡單', '爱很简单'] },
      { query: '陶喆 小鎮姑娘', aliases: ['小鎮姑娘', '小镇姑娘'] },
      { query: '陶喆 飛機場的10:30', aliases: ['飛機場的10:30', '飞机场的10:30'] },
      { query: '陶喆 黑色柳丁', aliases: ['黑色柳丁'] },
      { query: '方大同 愛愛愛', aliases: ['愛愛愛', '爱爱爱'] },
      { query: '方大同 特別的人', aliases: ['特別的人', '特别的人'] },
      { query: '方大同 三人遊', aliases: ['三人遊', '三人游'] },
      { query: '蔡健雅 紅色高跟鞋', aliases: ['紅色高跟鞋', '红色高跟鞋'] },
      { query: '蔡健雅 達爾文', aliases: ['達爾文', '达尔文'] },
      { query: '蔡健雅 別找我麻煩', aliases: ['別找我麻煩', '别找我麻烦'] },
      { query: '莫文蔚 慢慢喜歡你', aliases: ['慢慢喜歡你', '慢慢喜欢你'] },
      { query: '莫文蔚 盛夏的果實', aliases: ['盛夏的果實', '盛夏的果实'] },
      { query: '王菲 紅豆', aliases: ['紅豆', '红豆'] },
      { query: '王菲 我願意', aliases: ['我願意', '我愿意'] },
      { query: '李宗盛 山丘', aliases: ['山丘'] },
      { query: '周華健 朋友', aliases: ['朋友'] },
      { query: '任賢齊 心太軟', aliases: ['心太軟', '心太软'] },
      { query: '任賢齊 對面的女孩看過來', aliases: ['對面的女孩看過來', '对面的女孩看过来'] },
      { query: '光良 童話', aliases: ['童話', '童话'] },
      { query: '蕭煌奇 你是我的眼', aliases: ['你是我的眼'] },
      { query: '楊宗緯 洋蔥', aliases: ['洋蔥', '洋葱'] },
      { query: '范瑋琪 最初的夢想', aliases: ['最初的夢想', '最初的梦想'] },
      { query: '戴佩妮 你要的愛', aliases: ['你要的愛', '你要的爱'] },
      { query: '戴佩妮 怎樣', aliases: ['怎樣', '怎样'] },
      { query: '郭靜 下一個天亮', aliases: ['下一個天亮', '下一个天亮'] },
      { query: '李佳薇 煎熬', aliases: ['煎熬'] },
      { query: '李聖傑 痴心絕對', aliases: ['痴心絕對', '痴心绝对'] },
      { query: '高爾宣 Without You', aliases: ['Without You', 'without you'] },
      { query: '黃明志 漂向北方', aliases: ['漂向北方'] },
    ],
  },
  {
    id: 'jpop',
    name: 'J-Pop / 動漫',
    icon: '⚡',
    description: '精選 50 首 YOASOBI、LiSA、米津玄師、Ado 等人氣日文與動漫神曲',
    seedQueries: [
      { query: 'YOASOBI アイドル', aliases: ['アイドル', 'Idol', '偶像'] },
      { query: 'YOASOBI 群青', aliases: ['群青', 'Gunjou'] },
      { query: 'YOASOBI 夜に駆ける', aliases: ['夜に駆ける', 'Racing Into The Night', '向夜晚奔去'] },
      { query: 'YOASOBI 怪物', aliases: ['怪物', 'Monster'] },
      { query: 'LiSA 紅蓮華', aliases: ['紅蓮華', '红莲华', 'Gurenge'] },
      { query: 'LiSA 炎', aliases: ['炎', 'Homura'] },
      { query: 'LiSA Crossing Field', aliases: ['Crossing Field', 'crossing field'] },
      { query: '米津玄師 Lemon', aliases: ['Lemon', '檸檬'] },
      { query: '米津玄師 KICK BACK', aliases: ['KICK BACK', 'Kick Back'] },
      { query: '米津玄師 アイネクライネ', aliases: ['アイネクライネ', 'Eine Kleine'] },
      { query: 'Official髭男dism Pretender', aliases: ['Pretender'] },
      { query: 'Official髭男dism Subtitle', aliases: ['Subtitle'] },
      { query: 'Official髭男dism Cry Baby', aliases: ['Cry Baby'] },
      { query: 'Aimer 残響散歌', aliases: ['残響散歌', '殘響散歌', 'Zankyosanka'] },
      { query: 'Aimer カタオモイ', aliases: ['カタオモイ', 'Kataomoi', '單戀'] },
      { query: 'RADWIMPS 前前前世', aliases: ['前前前世', 'Zenzenzense'] },
      { query: 'RADWIMPS スパークル', aliases: ['スパークル', 'Sparkle', '火花'] },
      { query: 'RADWIMPS なんでもないや', aliases: ['なんでもないや', 'Nandemonaiya', '沒什麼大不了'] },
      { query: '宇多田ヒカル First Love', aliases: ['First Love', '初戀'] },
      { query: '宇多田ヒカル One Last Kiss', aliases: ['One Last Kiss'] },
      { query: 'Creepy Nuts Bling-Bang-Bang-Born', aliases: ['Bling-Bang-Bang-Born', 'BBBB'] },
      { query: '高橋洋子 残酷な天使のテーゼ', aliases: ['残酷な天使のテーゼ', '殘酷天使的行動綱領'] },
      { query: 'Ado うっせぇわ', aliases: ['うっせぇわ', 'Usseewa'] },
      { query: 'Ado 新時代', aliases: ['新時代', 'New Genesis'] },
      { query: 'Ado 唱', aliases: ['唱', 'Show'] },
      { query: 'King Gnu 白日', aliases: ['白日', 'Hakujitsu'] },
      { query: 'King Gnu 一途', aliases: ['一途', 'Ichizu'] },
      { query: 'King Gnu SPECIALZ', aliases: ['SPECIALZ', 'Specialz'] },
      { query: 'Vaundy 怪獣の花唄', aliases: ['怪獣の花唄', '怪獸的花歌', 'Kaiju no Hanauta'] },
      { query: 'Vaundy 踊り子', aliases: ['踊り子', 'Odoriko', '舞女'] },
      { query: '藤井風 死ぬのがいいわ', aliases: ['死ぬのがいいわ', 'Shinunoga E-Wa'] },
      { query: '藤井風 きらり', aliases: ['きらり', 'Kirari'] },
      { query: 'back number 高嶺の花子さん', aliases: ['高嶺の花子さん', '高嶺之花'] },
      { query: 'back number 水平線', aliases: ['水平線', 'Suiheisen'] },
      { query: 'Mrs. GREEN APPLE 青と夏', aliases: ['青と夏', 'Ao to Natsu'] },
      { query: 'Mrs. GREEN APPLE ライラック', aliases: ['ライラック', 'Lilac'] },
      { query: 'imase NIGHT DANCER', aliases: ['NIGHT DANCER', 'Night Dancer'] },
      { query: '優里 ドライフラワー', aliases: ['ドライフラワー', 'Dried Flower', '乾燥花'] },
      { query: 'あいみょん マリーゴールド', aliases: ['マリーゴールド', 'Marigold', '金盞花'] },
      { query: '菅田将暉 さよならエレジー', aliases: ['さよならエレジー', 'Sayonara Elegy'] },
      { query: '秦基博 ひまわりの約束', aliases: ['ひまわりの約束', '向日葵的約定'] },
      { query: '和田光司 Butter-Fly', aliases: ['Butter-Fly', 'Butterfly'] },
      { query: 'Linked Horizon 紅蓮の弓矢', aliases: ['紅蓮の弓矢', '紅蓮的弓箭'] },
      { query: 'UNISON SQUARE GARDEN シュガーソングとビターステップ', aliases: ['シュガーソングとビターステップ', 'Sugar Song and Bitter Step'] },
      { query: '澤野弘之 aLIEz', aliases: ['aLIEz', 'Aliez'] },
      { query: '緑黄色社会 Mela!', aliases: ['Mela!', 'Mela'] },
      { query: 'Eve 廻廻奇譚', aliases: ['廻廻奇譚', 'Kaikai Kitan'] },
      { query: '椎名林檎 丸ノ内サディスティック', aliases: ['丸ノ内サディスティック', '丸之內虐待狂'] },
      { query: '星野源 恋', aliases: ['恋', '戀', 'Koi'] },
      { query: 'ヨルシカ ただ君に晴れ', aliases: ['ただ君に晴れ', '只是晴朗'] },
    ],
  },
  {
    id: 'western',
    name: '西洋流行',
    icon: '🎸',
    description: '精選 50 首 Ed Sheeran、Taylor Swift、Bruno Mars 等全球熱播金曲',
    seedQueries: [
      { query: 'Ed Sheeran Shape of You', aliases: ['Shape of You'] },
      { query: 'Ed Sheeran Perfect', aliases: ['Perfect'] },
      { query: 'Ed Sheeran Thinking Out Loud', aliases: ['Thinking Out Loud'] },
      { query: 'Taylor Swift Blank Space', aliases: ['Blank Space'] },
      { query: 'Taylor Swift Shake It Off', aliases: ['Shake It Off'] },
      { query: 'Taylor Swift Cruel Summer', aliases: ['Cruel Summer'] },
      { query: 'Taylor Swift Love Story', aliases: ['Love Story'] },
      { query: 'The Weeknd Blinding Lights', aliases: ['Blinding Lights'] },
      { query: 'The Weeknd Starboy', aliases: ['Starboy'] },
      { query: 'The Weeknd Save Your Tears', aliases: ['Save Your Tears'] },
      { query: 'Maroon 5 Sugar', aliases: ['Sugar'] },
      { query: 'Maroon 5 Memories', aliases: ['Memories'] },
      { query: 'Adele Rolling in the Deep', aliases: ['Rolling in the Deep'] },
      { query: 'Adele Hello', aliases: ['Hello'] },
      { query: 'Adele Someone Like You', aliases: ['Someone Like You'] },
      { query: 'Coldplay Viva La Vida', aliases: ['Viva La Vida'] },
      { query: 'Coldplay Yellow', aliases: ['Yellow'] },
      { query: 'Coldplay Fix You', aliases: ['Fix You'] },
      { query: 'Billie Eilish bad guy', aliases: ['bad guy', 'Bad Guy'] },
      { query: 'Billie Eilish BIRDS OF A FEATHER', aliases: ['BIRDS OF A FEATHER', 'Birds of a Feather'] },
      { query: 'Imagine Dragons Believer', aliases: ['Believer'] },
      { query: 'Imagine Dragons Thunder', aliases: ['Thunder'] },
      { query: 'Bruno Mars Just the Way You Are', aliases: ['Just the Way You Are'] },
      { query: 'Bruno Mars Uptown Funk', aliases: ['Uptown Funk'] },
      { query: 'Bruno Mars 24K Magic', aliases: ['24K Magic'] },
      { query: 'Lady Gaga Bad Romance', aliases: ['Bad Romance'] },
      { query: 'Lady Gaga Poker Face', aliases: ['Poker Face'] },
      { query: 'Lady Gaga Shallow', aliases: ['Shallow'] },
      { query: 'Dua Lipa Levitating', aliases: ['Levitating'] },
      { query: 'Dua Lipa Don\'t Start Now', aliases: ['Don\'t Start Now', 'Dont Start Now'] },
      { query: 'Harry Styles As It Was', aliases: ['As It Was'] },
      { query: 'Harry Styles Watermelon Sugar', aliases: ['Watermelon Sugar'] },
      { query: 'Katy Perry Roar', aliases: ['Roar'] },
      { query: 'Katy Perry Firework', aliases: ['Firework'] },
      { query: 'Justin Bieber Sorry', aliases: ['Sorry'] },
      { query: 'Justin Bieber Peaches', aliases: ['Peaches'] },
      { query: 'Ariana Grande thank u next', aliases: ['thank u next', 'thank u, next'] },
      { query: 'Ariana Grande 7 rings', aliases: ['7 rings'] },
      { query: 'Shawn Mendes Senorita', aliases: ['Senorita', 'Señorita'] },
      { query: 'Lewis Capaldi Someone You Loved', aliases: ['Someone You Loved'] },
      { query: 'Sam Smith Stay With Me', aliases: ['Stay With Me'] },
      { query: 'OneRepublic Counting Stars', aliases: ['Counting Stars'] },
      { query: 'Sia Chandelier', aliases: ['Chandelier'] },
      { query: 'Rihanna Diamonds', aliases: ['Diamonds'] },
      { query: 'Drake Hotline Bling', aliases: ['Hotline Bling'] },
      { query: 'Post Malone Circles', aliases: ['Circles'] },
      { query: 'Queen Bohemian Rhapsody', aliases: ['Bohemian Rhapsody'] },
      { query: 'Michael Jackson Billie Jean', aliases: ['Billie Jean'] },
      { query: 'Sabrina Carpenter Espresso', aliases: ['Espresso'] },
      { query: 'Miley Cyrus Flowers', aliases: ['Flowers'] },
    ],
  },
];

function normalizeTrack(raw: ItunesRawTrack): MusicTrack | null {
  if (!raw.trackId || !raw.trackName || !raw.artistName || !raw.previewUrl) {
    return null;
  }
  const track: MusicTrack = {
    id: `it_${raw.trackId}`,
    trackName: raw.trackName.trim(),
    artistName: raw.artistName.trim(),
    previewUrl: raw.previewUrl,
  };
  if (raw.artworkUrl100) {
    track.artworkUrl = raw.artworkUrl100.replace('100x100bb', '300x300bb');
  }
  return track;
}

function jsonpRequest<T>(url: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const cbName = `__itunes_cb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const script = document.createElement('script');
    const win = window as unknown as Record<string, unknown>;
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error('iTunes 搜尋逾時'));
    }, 10000);

    const cleanup = () => {
      window.clearTimeout(timeout);
      delete win[cbName];
      script.remove();
    };

    win[cbName] = (data: T) => {
      cleanup();
      resolve(data);
    };

    script.src = `${url}&callback=${cbName}`;
    script.onerror = () => {
      cleanup();
      reject(new Error('無法連線至 iTunes 音樂搜尋服務'));
    };
    document.head.appendChild(script);
  });
}

export function deduplicateTracks(tracks: MusicTrack[]): MusicTrack[] {
  const seenIds = new Set<string>();
  const seenSigs = new Set<string>();
  const unique: MusicTrack[] = [];
  for (const t of tracks) {
    const sig = getTrackSignature(t);
    if (seenIds.has(t.id) || (sig && seenSigs.has(sig))) continue;
    seenIds.add(t.id);
    if (sig) seenSigs.add(sig);
    unique.push(t);
  }
  return unique;
}

export async function searchItunesTracks(
  query: string,
  limit = 15
): Promise<MusicTrack[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(trimmed)}&media=music&entity=song&country=TW&limit=${limit}`;

  let data: ItunesSearchResponse;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = (await res.json()) as ItunesSearchResponse;
  } catch {
    data = await jsonpRequest<ItunesSearchResponse>(url);
  }

  const normalized: MusicTrack[] = [];
  for (const raw of data.results || []) {
    const track = normalizeTrack(raw);
    if (track) normalized.push(track);
  }
  return deduplicateTracks(normalized);
}

export function loadSavedCustomPlaylist(): MusicTrack[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PLAYLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (t): t is MusicTrack =>
        t &&
        typeof t.id === 'string' &&
        typeof t.trackName === 'string' &&
        typeof t.artistName === 'string' &&
        typeof t.previewUrl === 'string'
    );
    return deduplicateTracks(valid);
  } catch {
    return [];
  }
}

export function saveCustomPlaylist(tracks: MusicTrack[]) {
  try {
    localStorage.setItem(
      CUSTOM_PLAYLIST_KEY,
      JSON.stringify(deduplicateTracks(tracks))
    );
  } catch {
    // ignore quota errors
  }
}

export async function loadPresetPlaylist(
  playlistId: string,
  onProgress?: (loaded: number, total: number) => void
): Promise<MusicTrack[]> {
  const preset =
    PRESET_PLAYLISTS.find((p) => p.id === playlistId) || PRESET_PLAYLISTS[0];
  const total = preset.seedQueries.length;

  // Check 24-hour local cache first for instant loading
  const cacheKey = `${PRESET_CACHE_PREFIX}${preset.id}`;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { savedAt: number; tracks: MusicTrack[] };
      if (
        parsed &&
        Array.isArray(parsed.tracks) &&
        parsed.tracks.length >= Math.min(20, total) &&
        Date.now() - parsed.savedAt < 24 * 60 * 60 * 1000
      ) {
        const cached = deduplicateTracks(parsed.tracks);
        onProgress?.(total, total);
        return cached;
      }
    }
  } catch {
    // ignore cache error
  }

  // Controlled concurrency pool to avoid Apple iTunes burst rate-limits when fetching 50 songs
  const results = new Array<MusicTrack | null>(total).fill(null);
  let nextIdx = 0;
  let completed = 0;
  const concurrency = 6;

  const worker = async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= total) break;
      const item = preset.seedQueries[idx];
      let track: MusicTrack | null = null;
      for (let attempt = 0; attempt < 2 && !track; attempt++) {
        try {
          if (attempt > 0) {
            await new Promise((r) => window.setTimeout(r, 320));
          }
          const found = await searchItunesTracks(item.query, 3);
          const first = found[0];
          if (first) {
            track = {
              ...first,
              aliases: item.aliases,
            };
          }
        } catch {
          // retry once
        }
      }
      results[idx] = track;
      completed++;
      onProgress?.(completed, total);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(concurrency, total) }, () => worker())
  );

  const tracks = deduplicateTracks(
    results.filter((t): t is MusicTrack => Boolean(t))
  );

  if (tracks.length > 0) {
    try {
      localStorage.setItem(
        cacheKey,
        JSON.stringify({ savedAt: Date.now(), tracks })
      );
    } catch {
      // ignore
    }
  }

  return tracks;
}

export function shuffleTracks<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
