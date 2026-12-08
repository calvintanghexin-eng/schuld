// @ts-check
// 《送终》（THE LAST TRADE）— 实机演出与交互分镜稿（100% 逐字同步《文案修正.txt》）

/**
 * 主线剧情与分支对白表
 */
export const SCRIPT = {
  // 【开场】纯黑屏 + 苍蝇撞玻璃 嗡——啪
  opening: [
    { text: '人死的时候，\n身体只是一块迅速变冷、开始发臭的肉。', sfx: 'fly_hit', tense: 1 },
    { text: '不管活着的时候多讲究，\n最后都一样。' },
  ],

  // 【前摇 · 档案室】
  archiveIntro: [
    { text: '「那天是你第一个进的门？」', interrogator: 'read', rookie: 'archive_stand' },
    { text: '「是我。还有所里刚分来的那个年轻协勤。」' },
    { text: '「卷宗上定的是自杀。三个没儿女的孤老头，赶在拆迁队推平房子前，约好了一块儿寻死。」' },
    { text: '「嗯。」' },
    { text: '对方停下手，把三张现场照片摊在桌面上。', effect: 'show_photos', sfx: 'paper_slide', interrogator: 'spread_photos', cg: 'cg_archive_photos' },
    { text: '「可这上头的凶器不对。」', cg: 'cg_archive_photos', tense: 1 },
    { text: '「剃头的死在磨刀石底下，磨刀的死在煤炉子边，卖煤的死在剃刀下。」', cg: 'cg_archive_photos', tense: 1 },
    { text: '「既然是自己动手，为什么不用自己手里的家伙？」', cg: null, interrogator: 'look_up', tense: 1 },
    { text: '我没有马上回答。喉咙里又泛起那天早上闻到的那股酸臭味。', effect: 'nausea_hit', tense: 1 },
  ],

  // 【外景 · 老街】到达与中段触发
  streetGateArrive: [
    { text: '我们到达老街的时候，太阳还没完全升起来。' },
  ],
  streetGateMid: [
    { text: '两边房屋早已搬空。只剩最里头三家破铺子还留着人。' },
    { text: '年轻的协勤：「老大，今天是最后一天啦。搞完就可以休假了。」' },
    { text: '早八点推土机进场，三个老头要被分头塞进三辆面包车，拉去三个不同郊县的福利院。', cg: 'cg_wrist_watch', sfx: 'watch_tick' },
    { text: '福利院是集体宿舍，按规定不准私带刀具和明火煤炉。', cg: 'cg_wrist_watch' },
    { text: '那些带不走的笨重家伙，八点钟全得留在屋里，随着老房子一起被推平。', cg: 'cg_wrist_watch' },
  ],

  // 敲门后停留 25 秒卡关提示（逐字按原稿 L51）
  doorWaitHint: [
    { text: '协勤：“不会出事了吧……老大，我们破门进去看看？”' },
  ],

  // 三间屋子动态初见尸体反应
  rookieFirstVomit: [
    { text: '「呕——！」跟在后头的年轻协勤一下子弯下腰，扶着门框剧烈地呕吐起来。', sfx: 'vomit', effect: 'nausea_hit', rookie: 'vomit', tense: 2 },
    { text: '我感到有些恶心。', pose: 'cover_nose', tense: 1 },
    { text: '我用手背掩住口鼻，示意他滚去门外喘气，自己蹲了下来。', pose: 'kneel', rookie: 'stumble_out' },
  ],
  subsequentNausea: [
    { text: '胃里那股恶心感又顶了上来。我用手背掩住口鼻，自己蹲了下来。', pose: 'kneel', effect: 'nausea_hit', tense: 1 },
  ],
  sharpenerSubsequentNausea: [
    { text: '胃里那股恶心感又顶了上来。我强忍着走近两步。', pose: 'cover_nose', effect: 'nausea_hit', tense: 1 },
  ],

  // 【第一间屋 · 理发铺】推门进屋
  barberEnterPre: [
    { text: '屋内狭隘得出奇。', tense: 1 },
    { text: '一股浓重的血腥气混着劣质剃须膏的腻味，顿时迎面扑进鼻子里。', tense: 1 },
    { text: '墙角的阴影里——', tense: 1 },
    { text: '——一具干瘪的躯体。', effect: 'corpse_shock', sfx: 'corpse_shock', rookie: 'shock', tense: 2 },
  ],
  barber3dIntro: [
    { text: '剃头匠老周仰面躺在地上。', tense: 2 },
  ],

  // 【第二间屋 · 磨刀铺】进屋（isFirst 为 true 时按原稿 L106 去掉“比隔壁还要窄，”）
  sharpenerEnterDarkFirst: [
    { text: '一股呛人肺管的冷煤灰味扑面而来，混着陈年铁锈的酸气。', pose: 'cover_nose' },
    { text: '屋里黑得像口棺材。', tense: 1 },
  ],
  sharpenerEnterDarkLater: [
    { text: '一股呛人肺管的冷煤灰味扑面而来，混着陈年铁锈的酸气。', pose: 'cover_nose' },
    { text: '屋里比隔壁还要窄，黑得像口棺材。', tense: 1 },
  ],
  sharpenerTearReveal: [
    { text: '我一把扯下糊在玻璃上的旧报纸。', pose: 'reach', sfx: 'paper_tear', effect: 'shaft_flash', tense: 1 },
    { text: '一道惨白的晨光斜劈进黑屋子里。', tense: 1 },
    { text: '光柱里，无数细碎的白煤灰和铁砂在空气中打转。' },
    { text: '我转过头，顺着光柱看过去——', tense: 1 },
    { text: '后墙根的矮木墩上——', tense: 1 },
    { text: '——又一具干瘪的躯体。', effect: 'corpse_shock', sfx: 'corpse_shock', tense: 2 },
  ],
  sharpenerTearRevealFirst: [
    { text: '我一把扯下糊在玻璃上的旧报纸。', pose: 'reach', sfx: 'paper_tear', effect: 'shaft_flash', tense: 1 },
    { text: '一道惨白的晨光斜劈进黑屋子里。', tense: 1 },
    { text: '光柱里，无数细碎的白煤灰和铁砂在空气中打转。' },
    { text: '我转过头，顺着光柱看过去——', tense: 1 },
    { text: '后墙根的矮木墩上——', tense: 1 },
    { text: '——一具干瘪的躯体。', effect: 'corpse_shock', sfx: 'corpse_shock', tense: 2 },
  ],
  sharpener3dIntro: [
    { text: '磨刀匠老李低着头靠墙坐着，脖子歪在一边，人早就硬了。', tense: 2 },
  ],

  // 【第三间屋 · 煤球店】进屋与越过柜台（按已见尸体数动态切换）
  coalEnter: [
    { text: '穿堂风顿时灌进屋内，把门外的雪沫子一直吹到木柜台根下。' },
    { text: '屋里弥漫着湿煤渣的土腥味，还有一股新鲜的、甜腻的铁锈味。', tense: 1 },
  ],
  coalOverCounterFirst: [
    { text: '我往里走了一步，越过柜台往里看——', tense: 1 },
    { text: '——一具干瘪的躯体。', effect: 'corpse_shock', sfx: 'corpse_shock', tense: 2 },
  ],
  coalOverCounterSecond: [
    { text: '我往里走了一步，越过柜台往里看——', tense: 1 },
    { text: '——又一具干瘪的躯体。', effect: 'corpse_shock', sfx: 'corpse_shock', tense: 2 },
  ],
  coalOverCounter: [
    { text: '我往里走了一步，越过柜台往里看——', tense: 1 },
    { text: '——第三具尸体。', effect: 'corpse_shock', sfx: 'corpse_shock', tense: 2 },
  ],
  coal3dIntro: [
    { text: '卖煤的老陈仰面靠在木箱上。', tense: 2 },
  ],

  // 门外协勤动态首屋台词（逐字按原稿 L265-270）
  rookieSnowByFirst: {
    barber: '他脸色苍白如纸，声音发抖：「老大……老周是被隔壁磨刀的老李砸死的？那块石头是老李头的……」',
    sharpener: '他脸色苍白如纸，声音发抖：「老大……老李是被里头卖煤的老陈闷死的？那只煤炉是老陈店里的……」',
    coal: '他脸色苍白如纸，声音发抖：「老大……老陈是被外头剃头的老周割了喉？那把剃刀是老周的……」',
  },
  rookieSnowSecond: '他蹲在地上抓着雪往嘴里塞。……看起来没法再跟着进屋了。',
  rookieFarShiver: '「老大……这最后一间，您自己看吧。」',
  rookieAllDone: [
    { text: '协勤：“……老大，可以走了吗？这地儿好晦气。”' },
  ],

  // 【后院 · 雪地上的脚印】
  backyardEnter: [
    { text: '后院是一片荒废的河滩空地，摆着一张石桌，三个石凳。地上积着昨晚下的雪。' },
  ],

  // 【终幕 · 回到档案室】
  archiveEndingAsk: [
    { text: '「所以，真是自杀？」', sfx: 'table_tap', interrogator: 'tap_table' },
    { text: '对面的人听完，手指在桌面上敲了敲，' },
    { text: '「可还是没道理啊。剃头匠自己有刀，磨刀匠自己也有刀，干嘛非要换着用块破石头往自己脑门上砸？」' },
    { text: '我低头看着桌上的塑料证物筐。', cg: 'cg_deduction_crate' },
  ],

  // 真结局：证物筐三件点击
  crateStone: [{ text: '老周的理发椅没沾一滴血。', cg: 'cg_deduction_crate', tense: 1 }],
  crateStove: [{ text: '老李的磨刀槽擦得干干净净。', cg: 'cg_deduction_crate', tense: 1 }],
  crateRazor: [{ text: '老陈死前拿自己的裤腿，把借来的剃刀擦亮了。', cg: 'cg_deduction_crate', tense: 1 }],

  archiveTrueAnswer: [
    { text: '「谁知道呢。」我说，「可能是嫌弃自己的血脏吧。」', cg: 'cg_silent_trade', tense: 1 },
  ],
  archiveNormalAnswer: [
    { text: '「谁知道呢。」我说，「后院的雪地上只有他们三个人的脚印，确实是自己动的手。」', cg: null, tense: 1 },
  ],
  archiveEndingTail: [
    { text: '对面的人嗤笑了一声，拿起桌上的公章，在结案单上「啪」地盖了个红印。', sfx: 'stamp', effect: 'stamp_shake', interrogator: 'stamp', cg: 'cg_archive_stamp' },
    { text: '「都要死的人了，还讲究这个。」', cg: null },
    { text: '他把卷宗合上，顺手丢进旁边的归档筐里。', sfx: 'paper_slide', interrogator: 'toss' },
    { text: '「行了，排除他杀。三个绝户没家属认领，这三样东西也没用，你顺手扔外头垃圾车里吧。」', interrogator: 'read' },
    { text: '「好。」' },
  ],

  // 【零勘察路线】（逐字逐行按原稿 L274-281，跳过垃圾桶）
  archiveZeroEnding: [
    { text: '「你连门都没进？」', sfx: 'table_tap', interrogator: 'look_up' },
    { text: '对面的人看着空荡荡的桌面，愣了一下。' },
    { text: '「快八点了，推土机等着进场。」' },
    { text: '「既然卷宗上定的是自杀，看与不看都一样。」' },
    { text: '对方沉默了两秒，嗤笑了一声，拿起公章在结案单上「啪」地盖了个红印。', sfx: 'stamp', effect: 'stamp_shake', interrogator: 'stamp', cg: 'cg_archive_stamp' },
    { text: '「也是。三个绝户，反正也没家属闹。」', cg: null },
    { text: '他把卷宗合上，丢进归档筐里。', sfx: 'paper_slide', interrogator: 'toss' },
    { text: '「行了，下班吧。」' },
  ],

  // 【尾声 · 铁皮垃圾桶】
  trashApproach: [
    { text: '我抱起那只塑料证物筐走出去。', sfx: 'bulldozer', pose: 'carry_full' },
    { text: '大院外头，推土机已经开进街口了，履带压碎青石板的轰鸣声传过来。' },
    { text: '我走到院墙边的铁皮垃圾桶旁。' },
  ],
  trashOpenLid: [
    { text: '我掀开盖子。桶里原本就有半桶食堂倒掉的馊水和烂菜叶。', sfx: 'bolt_open', effect: 'open_lid' },
  ],
  trashDump: [
    { text: '我把那块带血的磨刀石、烧瘪的铁皮炉，还有那把擦得干干净净的黑牛角剃刀，一股脑倒了进去。', sfx: 'trash_dump', effect: 'dump_slop', cg: 'cg_trash_slop' },
    { text: '馊水和烂菜叶一下子全糊在了牛角刀柄上。', cg: 'cg_trash_slop', tense: 1 },
    { text: '我把空塑料筐夹在腋下，拍了拍手上的灰，转身回了屋。', cg: null, pose: 'carry_empty', effect: 'walk_back_inside' },
  ],
};

/**
 * 3D 时停场景内交互点定义（世界坐标 + 逐字多段文本）
 * hidden: true 表示不亮交互提示（真结局隐藏判定点）
 */
export const HOTSPOTS_3D = {
  cg_corpse_zhou: [
    {
      id: 'z3_forehead',
      label: '额头',
      world: [0.16, 0.14, -0.56],
      rPx: 30,
      hidden: false,
      clicks: [
        '老周的半边额头塌了下去。',
        '黑红色的血从脑袋底下漫出来，已经半凝固了。',
      ],
    },
    {
      id: 'z3_stone',
      label: '头部旁的石头',
      world: [0.14, 0.30, -0.63],
      rPx: 32,
      hidden: false,
      clicks: [
        '砸碎他脑门的是一块粗砂磨刀石。石头棱角上还粘着灰白的碎发和皮肉，就滑落在他右肩边。',
        '这间窄小的理发铺里，根本没有磨刀的架子。',
      ],
    },
    {
      id: 'z3_towel',
      label: '后脑',
      world: [0.18, 0.05, -0.71],
      rPx: 30,
      hidden: false,
      clicks: [
        '他脑袋底下垫着一条叠了四折的厚灰毛巾。大半的血都被毛巾吸住了，血泊停在离理发椅底座半米远的地方。',
      ],
    },
    {
      id: 'z3_chair',
      label: '理发椅',
      world: [-0.66, 0.62, -0.05],
      rPx: 76,
      hidden: true,
      secretKey: 'chair',
      clicks: [
        '椅子被擦得干干净净，半点血星子都没溅上。',
      ],
    },
  ],
  cg_corpse_li: [
    {
      id: 'l3_chest',
      label: '胸口与嘴角',
      world: [0.0, 0.72, 0.14],
      rPx: 32,
      hidden: false,
      clicks: [
        '嘴角、下巴、还有敞开的破棉袄前襟上，糊满了大团大团咳出来的黑血，已经干成了硬壳。',
        '他磨了一辈子铁刀，肺早被铁砂磨空了。',
      ],
    },
    {
      id: 'l3_stove',
      label: '煤炉',
      world: [0.0, 0.38, 0.43],
      rPx: 36,
      hidden: false,
      clicks: [
        '他的两只破布鞋中间，摆着一只铁皮蜂窝煤炉。',
        '里面的蜂窝煤烧得干干净净，塌成一团死白灰。',
      ],
    },
    {
      id: 'l3_chin',
      label: '老李的下巴',
      world: [0.04, 0.92, 0.15],
      rPx: 28,
      hidden: false,
      clicks: [
        '我低头看了一眼老李青灰色的脸。暗红色的干瘪嘴唇周围，胡茬刮得干干净净。',
      ],
    },
  ],
  cg_corpse_chen: [
    {
      id: 'c3_neck',
      label: '颈部',
      world: [0.0, 0.72, -0.04],
      rPx: 30,
      hidden: false,
      clicks: [
        '他的喉咙几乎被割断了一半。气管和皮肉向外翻着。',
        '暗红的血顺着领口流下来，把那件黑棉袄浸得像块吸饱了血水的黑海绵，正顺着木箱沿，一滴、一滴往地上的残雪里落。',
      ],
    },
    {
      id: 'c3_chin',
      label: '下巴',
      world: [0.03, 0.89, -0.06],
      rPx: 28,
      hidden: false,
      clicks: [
        '老陈仰着的下巴上，胡子也是刚刮干净的。',
      ],
    },
    {
      id: 'c3_scale',
      label: '铁秤盘',
      world: [-0.66, 0.44, -0.26],
      rPx: 38,
      hidden: false,
      clicksBeforeBarber: '在他手边的铁秤盘里，摆着一把合拢的黑牛角剃刀。',
      clicks: [
        '在他手边的铁秤盘里，摆着一把合拢的黑牛角剃刀。那是剃头匠老周刀架上少掉的第五把刀。',
        '那把割断了老陈喉咙的剃刀干净的出奇，看不到太多血液的痕迹。',
      ],
    },
    {
      id: 'c3_pants',
      label: '右手与棉裤腿',
      world: [-0.21, 0.25, 0.23],
      rPx: 66,
      hidden: true,
      secretKey: 'pants',
      clicks: [
        '棉裤的大腿上，有一道长长的、平整的血抹子。',
        '棉裤上有刀割的痕迹。',
      ],
    },
  ],
};

/**
 * 2D 地图多段环境交互 & 全部 21 个彩蛋逐字文本表
 * （已清理 line 397 末尾误贴字符 "*]"）
 */
export const INSPECTS = {
  // ---- 档案室 ----
  arc_files: {
    egg: 'meta_files',
    sfx: 'paper_slide',
    clicks: [
      '全都是陈年旧案的卷宗，上面落了一层厚灰。',
      '最上面一本的封皮上写着：《关于玩家为什么还不肯出门办案的调查报告》。',
    ],
  },
  arc_typewriter: {
    egg: 're_typewriter',
    sfx: 'typewriter_key',
    clicks: [
      '一台积满灰尘的机械打字机。',
      '抽屉里没有色带。不过幸好，这也不是那种需要消耗色带才能存档的恐怖游戏。',
    ],
  },

  // ---- 外景 · 街口 ----
  gate_fog: {
    egg: 'meta_wall',
    clicks: [
      '再往那边走就离开百汇巷的勘查范围了。',
      '前面有一股无形的神秘力量挡住了我的去路。在行业里，人们一般称之为「空气墙」，或者「美工没画完的地方」。',
      '还是乖乖回去看现场吧，别为难地图边界了。',
    ],
  },
  gate_dozer: {
    egg: 'obs_dozer',
    clicks: [
      '预热中的推土机。早八点一到，就会开进来把这条街推平。',
      '驾驶室里没人，座位上放着半根油条和一杯豆浆。',
      '别想了，我没有推土机驾照。',
    ],
  },
  gate_pipe: {
    clicks: [
      '水一周前就断了。',
    ],
  },
  gate_wire: {
    sfx: 'spark',
    clicks: [
      '快要坏掉了。',
      '似乎是偷接的电线。',
    ],
  },
  gate_houses: {
    egg: 'obs_houses',
    clicks: [
      '早就搬空了，连窗框都被房主卸走当柴烧了。',
      '里面什么也没有。没有宝箱，也没有打碎后能掉金币的陶罐。',
    ],
  },
  gate_cig: {
    egg: 'disco_cig',
    clicks: [
      '雪泥里踩着半截早已冻硬的劣质烟头。',
      '我蹲下来盯着它看了五秒，试图从滤嘴的咬痕里推理出抽烟者的身高、体重和童年创伤。',
      '失败了。这大概只是拆迁队司机刚才随手吐掉的。我的脑子里并没有二十四种人格来帮我破案。',
    ],
  },
  rookie_idle: {
    egg: 'obs_rookie',
    clicks: [
      '「老大，今天是最后一天啦。搞完就可以休假了。」',
      '「早知道这鬼地方这么冷，出门就多穿条秋裤了……」',
      '「老大，你老戳我干嘛？我脸上又没写着凶手的名字。」',
    ],
  },

  // ---- 外景 · 老街深处 ----
  shops_pole: {
    sfx: 'barber_pole',
    cg: 'cg_barber_pole',
    clicks: [
      '红蓝转灯已经老化了，两个颜色的灯一明一暗。',
      '「吱——嘎——」',
    ],
  },
  shops_flyer: {
    egg: 'meta_flyer',
    sfx: 'paper_slide',
    clicks: [
      '上面糊满了乱七八糟的小广告，已经被风雪吹烂了。',
      '勉强能看清最上面一张：「高价回收旧彩电、报废显卡、以及艺术节截止日前没做完的工程文件。」',
      '最底下还有一行极小的铅印字：「如果你连点三次看到了这里，说明这面墙没有白画。」',
    ],
  },
  shops_plant: {
    egg: 're_plant',
    clicks: [
      '不知道哪户人家搬走时丢在门口的绿植，叶片已经冻得发脆了。',
      '别看了，就算把它拔下来和红草混在一起嚼碎，也没法恢复生命值。',
    ],
  },
  shops_ladder: {
    egg: 'aa_ladder',
    clicks: [
      '一把破旧的梯子，上面落满了雪。',
      '年轻的协勤凑过来：「老大，严格来说，这种应该叫『人字梯』吧？」',
      '你决定不要在这种毫无意义的问题上跟他争论。',
    ],
  },
  shops_tv: {
    egg: 'meta_tv',
    clicks: [
      '只剩下一个塑料空壳的老电视机，里面的显像管早被人拆走卖钱了。',
      '透过空的屏幕框往里看，后面的砖墙依然是扁平的 2D 画面。',
      '看来在这个游戏里，只有死人才能享受到 3D 渲染的经费预算。',
    ],
  },

  // ---- 理发铺室内 ----
  barber_sink: {
    clicks: [
      '洗手池的铝碗里，还剩着昨晚打起的肥皂沫。水盆底沉着一撮刚刮下来的花白胡茬。',
      '老周自己下巴上也是光溜溜的。昨晚死之前，他还给别人刮过脸。',
    ],
  },
  barber_drain: {
    egg: 'sh2_drain',
    clicks: [
      '下水口被黑色的淤泥堵死了，里面似乎卡着什么东西。',
      '哪怕里面藏着什么关键道具，我也绝对不会把手伸进去掏的。',
      '……到底是谁会在游戏里干那种恶心的事啊。',
    ],
  },
  barber_mirror: {
    egg: 'ut_mirror',
    clicks: [
      '镜面已经氧化发黑了，模糊地映出我的脸。',
      '尽管看过了这么多糟糕的现场，镜子里依然只是个想准点下班的你。',
    ],
  },
  barber_rack: {
    clicks: [
      '镜台上的木刀架有五个槽。',
      '前四个槽里整整齐齐插着四把涂了防锈猪油的剃刀。最右边第五格是空的。',
    ],
  },
  barber_drawer: {
    sfx: 'drawer',
    cg: 'cg_barber_mirror',
    clicks: [
      '抽屉里只有一个空的绒布刀盒，盒盖上拿铅笔写着几个歪歪扭扭的字：「五号黑牛角，借老陈。」',
    ],
  },
  barber_switch: {
    egg: 'stanley_switch',
    sfx: 'switch_click',
    clicks: [
      '「咔哒。」灯没亮，里面的灯泡早就拧走了。',
      '「咔哒、咔哒。」依然没有亮。',
      '不管你再拉多少次，墙上都不会突然滑开一道暗门，屏幕上也不会弹出什么隐藏成就。',
      '「咔哒。」……好吧，如果听这个音效会让你觉得解压，请便。',
    ],
  },

  // ---- 磨刀铺室内 ----
  sharp_shadow_dark: {
    clicks: [
      '太黑了，什么也看不清，只觉得墙根底下好像坐着个人。',
    ],
  },
  sharp_bench: {
    clicks: [
      '他坐的矮木墩，离屋子中间的磨刀长凳大概三步远。',
    ],
  },
  sharp_slot_hidden: {
    secretKey: 'slot',
    clicks: [
      '用来卡磨刀石的木槽被人擦得干干净净。',
      '磨刀石不知去向。',
    ],
  },
  sharp_knives: {
    egg: 'obs_knives',
    cg: 'cg_sharpener_knives',
    clicks: [
      '墙上整整齐齐挂着十七把旧菜刀。',
      '刀刃全拿旧报纸包着，上面写着半年前搬走的街坊的姓。',
      '我不需要拿走它们。这又不是什么需要合成武器的游戏。',
    ],
  },
  sharp_paper_scrap: {
    egg: 'meta_pixels',
    sfx: 'paper_slide',
    clicks: [
      '半张被踩脏的旧报纸，角落里印着密密麻麻的小字。',
      '我把脸凑到距离纸面两厘米的地方，依然只看清了一团只有几个像素点的黑块。',
      '受限于这个世界的分辨率，这行字注定是个永远解不开的谜了。',
    ],
  },

  // ---- 煤球店室内 ----
  coal_bulb: {
    clicks: [
      '头顶那根电线吊着的昏黄灯泡在风里左右摇晃。',
    ],
  },
  coal_heap: {
    egg: 'obs_coal',
    clicks: [
      '齐胸高的黑煤垛在黄光下泛起油腻的乌光。',
      '码得非常整齐，目测有好几百块。',
      '……我为什么要站在案发现场数死人的蜂窝煤？',
      '一共是三百四十二块。好了，一丁点线索也没有，别再点了。',
    ],
  },
  coal_snow_blood: {
    clicks: [
      '柜台根下的那层残雪上，有一滩暗红的印子。',
      '柜台后头的暗处，正往下滴着什么。',
    ],
  },
  coal_chalk: {
    cg: 'cg_coal_chalk',
    // 严格按 line 193：只展示手写墙字 CG，不把两行字内容重复打到对话框！
    clicks: [
      '红砖墙上拿白粉笔写着两行字。',
      '字隐隐约约，几乎看不清楚。旁边的煤块已经堆积如山。',
    ],
  },
  coal_radio: {
    egg: 'meta_radio',
    clicks: [
      '早就没电了。拧了一下旋钮，只有「滋啦——滋啦——」的白噪音。',
      '拍了一巴掌，里面突然传出半句走调的播音：「……欢迎各位参观本届艺术节，请勿拍打展台……」随后彻底没声了。',
    ],
  },

  // ---- 后院河滩 ----
  by_prints: {
    cg: 'cg_backyard_footprints',
    clicks: [
      '雪地上只有三行脚印。从石桌旁分开，各自走进三间铺子的后门。',
      '没有任何一行脚印，抵达过别人的屋子。',
    ],
  },
  by_table: {
    cg: 'cg_backyard_table',
    clicks: [
      '石桌上倒扣着三个搪瓷茶缸，上面落了一层薄雪。',
      '桌面上留着三道印子：一道长方形的磨刀石压出的凹痕；一道铁皮煤炉底座留下的黑灰圈；还有一滴剃刀轴缝里蹭上的防锈猪油。',
    ],
  },
  by_river: {
    egg: 'obra_ship',
    clicks: [
      '河面冻得严严实实。远处的雾气里，停着一条破木船的残骸。',
      '船帮上隐约印着半截褪色的英文字母：「Obra……」，后面的字烂掉了。',
      '反正在这鬼地方，水底下不会有八条腿的海怪钻出来。',
    ],
  },
  by_crow: {
    egg: 'rusty_crow',
    sfx: 'crow_caw',
    clicks: [
      '一只乌鸦缩着脖子蹲在墙头，正死死盯着我看。',
      '「嘎——」',
      '它低头吐出一颗正方体形状的黑煤渣，拍拍翅膀飞走了。',
    ],
  },
  by_cap: {
    egg: 'fallout_cap',
    sfx: 'bottle_cap',
    clicks: [
      '一个生锈的铁皮汽水瓶盖，被冻在泥里。',
      '我不打算把它抠出来塞进兜里。距离核战爆发大概还有好几百年，这东西目前还不能当货币使。',
      '而且我今天穿的这件外套，并没有配备无限容量的物品栏。',
    ],
  },
  by_fog: {
    egg: 'meta_wall',
    clicks: [
      '再往那边走就离开百汇巷的勘查范围了。',
      '前面有一股无形的神秘力量挡住了我的去路。在行业里，人们一般称之为「空气墙」，或者「美工没画完的地方」。',
      '还是乖乖回去看现场吧，别为难地图边界了。',
    ],
  },
};

export const DOOR_TEXTS = {
  barber: {
    knock1: '我们敲了门，没人答应。',
    open: '木门没锁，只是虚掩着。我伸手推开门。',
    leave: '奇怪。你决定先去看看其他两间屋子。',
  },
  sharpener: {
    knock1: '我们敲了门，屋里静悄悄的，没人回应。',
    knock2: '门缝和窗缝全拿旧报纸塞死了，堵得连根针都插不进。',
    open: '我用指甲抠出塞在门缝里的硬报纸条，抬脚顶开木门。',
    leave: '封得死死的。你决定先去看看别的屋子。',
  },
  coal: {
    knock1: '我敲了门，里面只有穿堂风的声音。',
    open: '我伸手推开木门。',
    leave: '你决定先去看看别的地方。',
  },
  coal_back: {
    bolt1: '屋里那股甜腥的血味让人喘不上气。后门插着木栓。',
    open: '我伸手拉开了煤球店通往河滩的后门。冷风夹着雪沫子扑在脸上。',
  },
};
