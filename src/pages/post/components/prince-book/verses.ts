// 两版的选词和语序不同，分别用原文中的短句定位。
type Effect =
  | 'balance'
  | 'bloom'
  | 'dune'
  | 'dusk'
  | 'flight'
  | 'laugh'
  | 'pencil'
  | 'pulse'
  | 'shadow'
  | 'sprout'
  | 'stars'
  | 'steps'
  | 'tear'
  | 'ties'
  | 'time'
  | 'unseen'
  | 'water'
  | 'wheat'
type Ending =
  | 'flight'
  | 'parting'
  | 'garden'
  | 'wings'
  | 'scales'
  | 'home'
  | 'ties'
  | 'breeze'
  | 'hours'
  | 'heart'
  | 'vow'
  | 'oasis'
  | 'laughter'
  | 'return'

export type Verse = [
  chapter: number,
  effect: Effect,
  zh: string,
  en: string,
  ending?: Ending,
]

export const verses: Verse[] = [
  [
    0,
    'flight',
    '所有的大人都曾经是孩子',
    'All grown-ups were once children',
    'flight',
  ],
  [
    1,
    'pencil',
    '靠他们自己什么也弄不懂',
    'Grown-ups never understand anything by themselves',
  ],
  [2, 'shadow', '孤独地生活着', 'I lived my life alone'],
  [4, 'pencil', '就爱数目字', 'Only from these figures'],
  [
    4,
    'flight',
    '我们才不在乎那些编号呢',
    'figures are a matter of indifference',
  ],
  [
    4,
    'tear',
    '忘记一个朋友，这太叫人悲伤了',
    'To forget a friend is sad',
    'parting',
  ],
  [5, 'sprout', '给星球梳洗', 'attend to the toilet of your planet'],
  [
    6,
    'dusk',
    '当人们感到非常苦闷时，总是喜欢日落的',
    'one loves the sunset, when one is so sad',
  ],
  [
    7,
    'stars',
    '亿万颗星星中独一无二的一株花',
    'one single blossom grows in all the millions and millions of stars',
    'garden',
  ],
  [7, 'tear', '泪水的世界是多么神秘啊', 'the land of tears'],
  [
    8,
    'bloom',
    '看看花，闻闻它就得了',
    'One should simply look at them and breathe their fragrance',
  ],
  [
    8,
    'pencil',
    '我应该根据她的行为，而不是根据她的话来判断她',
    'judged by deeds and not by words',
  ],
  [
    8,
    'pulse',
    '我当时太年青，还不懂得爱她',
    'too young to know how to love her',
  ],
  [9, 'bloom', '希望你能幸福', 'Try to be happy'],
  [9, 'pulse', '的确，我爱你', 'Of course I love you'],
  [
    9,
    'flight',
    '我要是想认识蝴蝶，经不起两三只尺蠖是不行的',
    'two or three caterpillars if I wish to become acquainted with the butterflies',
    'wings',
  ],
  [
    10,
    'pencil',
    '向每个人提出的要求应该是他们所能做到的',
    'One must require from each one the duty which each one can perform',
  ],
  [
    10,
    'balance',
    '审判自己比审判别人要难得多',
    'much more difficult to judge oneself than to judge others',
    'scales',
  ],
  [
    11,
    'shadow',
    '这些大人，肯定是十分古怪的',
    'The grown-ups are certainly very odd',
  ],
  [12, 'shadow', '为了忘却我的羞愧', 'Forget that I am ashamed'],
  [13, 'stars', '但是你对星星并没有用处', 'you are of no use to the stars'],
  [
    14,
    'dusk',
    '这差事真美妙，就是真正有用的了',
    'since it is beautiful, it is truly useful',
  ],
  [
    14,
    'ties',
    '唯一可以和他交成朋友的人',
    'the only one of them all whom I could have made my friend',
  ],
  [15, 'shadow', '有很快就会消失的危险', 'in danger of speedy disappearance'],
  [
    17,
    'stars',
    '重新找到自己的星球',
    'each one of us may find his own again',
    'home',
  ],
  [17, 'shadow', '到了有人的地方，也一样孤独', 'It is also lonely among men'],
  [
    18,
    'flight',
    '风吹着他们到处跑。他们没有根',
    'The wind blows them away. They have no roots',
  ],
  [
    20,
    'bloom',
    '我还以为我有一朵独一无二的花呢',
    'I thought that I was rich, with a flower that was unique in all the world',
  ],
  [21, 'ties', '建立联系', 'establish ties', 'ties'],
  [21, 'ties', '我们就互相不可缺少了', 'we shall need each other'],
  [21, 'pulse', '你就是世界上唯一的了', 'you will be unique in all the world'],
  [21, 'bloom', '她把我驯服了', 'she has tamed me'],
  [21, 'steps', '与众不同的脚步声', 'the sound of a step'],
  [
    21,
    'wheat',
    '我甚至会喜欢那风吹麦浪的声音',
    'I shall love to listen to the wind in the wheat',
    'breeze',
  ],
  [21, 'ties', '请你驯服我吧', 'Please—tame me'],
  [
    21,
    'ties',
    '只有被驯服了的事物，才会被了解',
    'One only understands the things that one tames',
  ],
  [
    21,
    'steps',
    '如果你想要一个朋友，那就驯服我吧',
    'If you want a friend, tame me',
  ],
  [
    21,
    'shadow',
    '话语是误会的根源',
    'Words are the source of misunderstandings',
  ],
  [21, 'steps', '每天，你坐得靠我更近些', 'a little closer to me, every day'],
  [
    21,
    'time',
    '你下午四点钟来，那么从三点钟起，我就开始感到幸福',
    "you come at four o'clock in the afternoon, then at three o'clock I shall begin to be happy",
    'hours',
  ],
  [21, 'time', '应当有一定的仪式', 'One must observe the proper rites'],
  [
    21,
    'time',
    '使某一天与其他日子不同，使某一时刻与其他时刻不同',
    'make one day different from other days, one hour from other hours',
  ],
  [21, 'wheat', '由于麦子颜色的缘故', 'the color of the wheat fields'],
  [21, 'bloom', '世界上独一无二的玫瑰', 'yours is unique in all the world'],
  [
    21,
    'shadow',
    '你们很美，但你们是空虚的',
    'You are beautiful, but you are empty',
  ],
  [21, 'bloom', '因为她是我的玫瑰', 'Because she is my rose'],
  [
    21,
    'pulse',
    '只有用心才能看得清',
    'only with the heart that one can see rightly',
    'heart',
  ],
  [
    21,
    'unseen',
    '实质性的东西，用眼睛是看不见的',
    'what is essential is invisible to the eye',
  ],
  [
    21,
    'ties',
    '你现在要对你驯服过的一切负责到底',
    'You become responsible, forever, for what you have tamed',
    'vow',
  ],
  [21, 'bloom', '我要对我的玫瑰负责', 'I am responsible for my rose'],
  [
    22,
    'flight',
    '人们是从来也不会满意自己所在的地方的',
    'No one is ever satisfied where he is',
  ],
  [
    22,
    'stars',
    '只有孩子知道他们自己在寻找什么',
    'Only the children know what they are looking for',
  ],
  [
    23,
    'steps',
    '悠哉游哉地向水泉走去',
    'walk at my leisure toward a spring of fresh water',
  ],
  [24, 'ties', '有过一个朋友也好么', 'a good thing to have had a friend'],
  [24, 'water', '水对心也是有益处的', 'Water may also be good for the heart'],
  [
    24,
    'stars',
    '星星是很美的，因为有一朵人们看不到的花',
    'because of a flower that cannot be seen',
  ],
  [24, 'dune', '使沙漠更加美丽的', 'What makes the desert beautiful', 'oasis'],
  [24, 'water', '藏着一口井', 'it hides a well'],
  [
    24,
    'unseen',
    '使它们美丽的东西是看不见的',
    'is something that is invisible',
  ],
  [24, 'unseen', '最重要的是看不见的', 'What is most important is invisible'],
  [24, 'dusk', '应该保护灯焰', 'a flame that might be extinguished'],
  [
    25,
    'bloom',
    '一朵玫瑰花或一点儿水',
    'one single rose, or in a little water',
  ],
  [25, 'pulse', '应该用心去寻找', 'One must look with the heart', 'heart'],
  [
    25,
    'tear',
    '如果被人驯服了，就可能会要哭的',
    'One runs the risk of weeping a little',
    'parting',
  ],
  [
    26,
    'unseen',
    '重要的事，是看不见的',
    'The thing that is important is the thing that is not seen',
  ],
  [
    26,
    'bloom',
    '所有的星星上都好象开着花',
    'All the stars are a-bloom with flowers',
    'garden',
  ],
  [
    26,
    'stars',
    '人们眼里的星星并不都一样',
    'they are not the same things for different people',
  ],
  [26, 'laugh', '会笑的星星', 'stars that can laugh', 'laughter'],
  [26, 'ties', '你将永远是我的朋友', 'You will always be my friend'],
  [26, 'water', '五亿口水井', 'five hundred million springs of fresh water'],
  [26, 'bloom', '我是要对她负责的', 'I am responsible for her'],
  [
    26,
    'shadow',
    '他轻轻地象一棵树一样倒在地上',
    'He fell as gently as a tree falls',
  ],
  [27, 'laugh', '倾听着星星', 'listen to the stars'],
  [27, 'tear', '小铃铛都变成泪珠了', 'bells are changed to tears'],
  [
    27,
    'stars',
    '你们就会看到一切都变了样',
    'you will see how everything changes',
  ],
  [
    27,
    'dusk',
    '世界上最美也是最凄凉的地方',
    'the loveliest and saddest landscape in the world',
  ],
  [
    27,
    'time',
    '请你们就在那颗星星底下等一等',
    'Wait for a time, exactly under the star',
  ],
  [27, 'flight', '他又回来了', 'he has come back', 'return'],
]
