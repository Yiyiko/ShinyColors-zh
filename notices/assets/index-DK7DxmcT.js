(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=`https://assets.283-studio.org`,t=`sczh-notice-sync-v1`,n=[{key:`all`,label:`全部公告`,subLabel:`すべてのお知らせ`},{key:`topics`,label:`热门主题`,subLabel:`トピックス`},{key:`problem`,label:`维护·问题`,subLabel:`メンテナンス・不具合`},{key:`contents`,label:`内容信息`,subLabel:`コンテンツ情報`}],r=[{key:`early`,label:`上旬`,range:`1–10日`,shortLabel:`上`},{key:`mid`,label:`中旬`,range:`11–20日`,shortLabel:`中`},{key:`late`,label:`下旬`,range:`21–月末`,shortLabel:`下`}],i={campaign:{label:`大型活动`,color:`#0369a1`,bg:`#e0f2fe`,border:`#7dd3fc`},gasha:{label:`卡池`,color:`#c2410c`,bg:`#ffedd5`,border:`#fdba74`},event:{label:`活动`,color:`#0f766e`,bg:`#ccfbf1`,border:`#5eead4`},event_notice:{label:`活动预告`,color:`#0e7490`,bg:`#cffafe`,border:`#67e8f9`},update:{label:`更新`,color:`#15803d`,bg:`#dcfce7`,border:`#86efac`},maintenance:{label:`维护`,color:`#7e22ce`,bg:`#f3e8ff`,border:`#d8b4fe`},problem:{label:`问题`,color:`#be123c`,bg:`#ffe4e6`,border:`#fda4af`},ticket:{label:`券`,color:`#a16207`,bg:`#fef9c3`,border:`#fde047`},ticket_v2:{label:`券`,color:`#a16207`,bg:`#fef9c3`,border:`#fde047`},song_info:{label:`乐曲信息`,color:`#be185d`,bg:`#fce7f3`,border:`#f9a8d4`},package:{label:`礼包`,color:`#4338ca`,bg:`#e0e7ff`,border:`#a5b4fc`},information:{label:`通知`,color:`#475569`,bg:`#f1f5f9`,border:`#cbd5e1`}},a=[{key:`casting`,label:`选角精选（キャスコレ）`,jpName:`キャスティングコレクション`,shortLabel:`选角`,subLabel:`演技/剧本限定`,description:`聚焦偶像出演戏剧/角色扮演的限定系列（特训解锁剧本与专属主页语音）。`,tier:`flagship`,isCore:!0,color:`#db2777`,bg:`#fdf2f8`,border:`#f9a8d4`,textColor:`#9d174d`,order:1},{key:`prelude`,label:`序曲精选（プレコレ）`,jpName:`プレリュードコレクション`,shortLabel:`序曲`,subLabel:`幼年/过去篇`,description:`描绘偶像过往与幼年时期的月度限定系列。`,tier:`flagship`,isCore:!0,color:`#7c3aed`,bg:`#f5f3ff`,border:`#c4b5fd`,textColor:`#5b21b6`,order:2},{key:`twilight`,label:`暮光之灯（トワコレ）`,jpName:`トワイライツコレクション`,shortLabel:`暮光`,subLabel:`高阶限定`,description:`拥有强力技能与特殊演出的高阶限定系列（无法使用普通特训叶月）。`,tier:`flagship`,isCore:!0,color:`#d97706`,bg:`#fffbeb`,border:`#fcd34d`,textColor:`#92400e`,order:3},{key:`parallel`,label:`平行收藏（パラコレ）`,jpName:`パラレルコレクション`,shortLabel:`平行`,subLabel:`IF/未来篇限定`,description:`描绘偶像平行世界线与未来姿态的限定系列。`,tier:`flagship`,isCore:!0,color:`#0891b2`,bg:`#ecfeff`,border:`#67e8f9`,textColor:`#155e75`,order:4},{key:`my_songs`,label:`个人曲精选（マイコレ）`,jpName:`My Songs Collection`,shortLabel:`个人曲`,subLabel:`Solo MV限定`,description:`附带偶像个人曲 MV 与异色 ver. 解锁的限定系列。`,tier:`flagship`,isCore:!0,color:`#059669`,bg:`#ecfdf5`,border:`#6ee7b7`,textColor:`#065f46`,order:5},{key:`refrac7ions`,label:`REFRAC7IONS 特别卡池`,jpName:`REFRAC7IONS`,shortLabel:`REFRAC7IONS`,subLabel:`企划联动限定`,description:`REFRAC7IONS 企划联动的特别偶像卡池。`,tier:`featured`,isCore:!0,color:`#2563eb`,bg:`#eff6ff`,border:`#93c5fd`,textColor:`#1e40af`,order:6},{key:`pinup`,label:`特别插画（ピンナップ）`,jpName:`特別ピンナップアイドル`,shortLabel:`特别插画`,subLabel:`单卡特别版`,description:`季节或主题单卡 UP 的特别插画卡池。`,tier:`featured`,isCore:!0,color:`#e11d48`,bg:`#fff1f2`,border:`#fda4af`,textColor:`#9f1239`,order:7},{key:`special_theme`,label:`特别企划·主题池`,jpName:`特別アイドル / 企画テーマ`,shortLabel:`特别企划`,subLabel:`剧场/投票企划`,description:`含工作抓拍、换位企划、情景短剧、Shiny Act、奇幻主题、夏日偶像等特别卡池。`,tier:`featured`,isCore:!0,color:`#4f46e5`,bg:`#eef2ff`,border:`#a5b4fc`,textColor:`#3730a3`,order:8},{key:`shiny_exp`,label:`闪耀扩展（SE）`,jpName:`シャイニーエクスパンション`,shortLabel:`闪耀扩展`,subLabel:`SE 冠名限定`,description:`冠名「〜シャイニーエクスパンション〜」的期间限定卡池。`,tier:`featured`,isCore:!0,color:`#0d9488`,bg:`#f0fdfa`,border:`#5eead4`,textColor:`#115e59`,order:9},{key:`limited`,label:`期间限定卡池`,jpName:`期間限定スタンプガシャ`,shortLabel:`期间限定`,subLabel:`常规限定卡池`,description:`常规周期的期间限定卡池 Plus 及含限定的活动卡池。`,tier:`featured`,isCore:!0,color:`#ea580c`,bg:`#fff7ed`,border:`#fdba74`,textColor:`#9a3412`,order:10},{key:`regular`,label:`常驻新卡池`,jpName:`恒常スタンプガシャ`,shortLabel:`常驻`,subLabel:`并入白金池`,description:`结束后并入白金常驻池的新偶像卡池（兼容 2024 上半年无「スタンプ」旧命名）。`,tier:`featured`,isCore:!0,color:`#475569`,bg:`#f1f5f9`,border:`#cbd5e1`,textColor:`#334155`,order:11},{key:`collab`,label:`联动卡池`,jpName:`コラボガシャ`,shortLabel:`联动`,subLabel:`跨作品联动`,description:`与其他作品联动举办的特别卡池。`,tier:`featured`,isCore:!0,color:`#9333ea`,bg:`#faf5ff`,border:`#d8b4fe`,textColor:`#6b21a8`,order:12},{key:`birthday`,label:`生日卡池（BD）`,jpName:`HAPPY BIRTHDAY スタンプガシャ`,shortLabel:`生日`,subLabel:`偶像生贺限定`,description:`各偶像生日当天开启的含限定 HAPPY BIRTHDAY 生日卡池。`,tier:`campaign`,isCore:!0,color:`#ec4899`,bg:`#fce7f3`,border:`#f472b6`,textColor:`#9d174d`,order:13},{key:`free_pull`,label:`免费10连·纪念池`,jpName:`無料10連・記念ガシャ`,shortLabel:`免费10连`,subLabel:`免费抽卡活动`,description:`每日一次免费 10 连、周年倒计时及 SSR 倍率纪念活动卡池。`,tier:`campaign`,isCore:!0,color:`#16a34a`,bg:`#f0fdf4`,border:`#86efac`,textColor:`#166534`,order:14},{key:`mix_fest`,label:`周年·混合限定祭`,jpName:`前夜祭 / 混合スタンプガシャ`,shortLabel:`混合祭`,subLabel:`多系列同池`,description:`暮光/平行/个人曲/限定多系列混合的前夜祭或季节庆典卡池。`,tier:`campaign`,isCore:!0,color:`#0284c7`,bg:`#e0f2fe`,border:`#7dd3fc`,textColor:`#075985`,order:15},{key:`whisper`,label:`耳语语音卡池`,jpName:`ささやきボイス付きガシャ`,shortLabel:`耳语语音`,subLabel:`语音副池/复刻`,description:`附带耳语语音偶像的阶梯卡池及复刻卡池。`,tier:`sub`,isCore:!1,color:`#a855f7`,bg:`#faf5ff`,border:`#d8b4fe`,textColor:`#6b21a8`,order:16},{key:`afterparty`,label:`LIVE 纪念·庆功池`,jpName:`打ち上げ / LIVE記念ガシャ`,shortLabel:`LIVE庆功`,subLabel:`演唱会纪念`,description:`各场演唱会及巡演纪念、庆功宴卡池。`,tier:`sub`,isCore:!1,color:`#0369a1`,bg:`#f0f9ff`,border:`#7dd3fc`,textColor:`#0c4a6e`,order:17},{key:`costume`,label:`服装卡池`,jpName:`コスチュームガシャ`,shortLabel:`服装`,subLabel:`衣装付费/复刻`,description:`以解锁衣装/服装为主的有偿限定与复刻卡池。`,tier:`sub`,isCore:!1,color:`#6d28d9`,bg:`#f5f3ff`,border:`#c4b5fd`,textColor:`#4c1d95`,order:18},{key:`casting_voice`,label:`选角联动称号池`,jpName:`キャスコレ連動テーマボイス称号`,shortLabel:`联动称号`,subLabel:`选角配套副池`,description:`与选角精选同步开启的「主题语音称号」配套卡池。`,tier:`sub`,isCore:!1,color:`#be185d`,bg:`#fdf2f8`,border:`#fbcfe8`,textColor:`#831843`,order:19},{key:`rerun`,label:`复刻卡池`,jpName:`復刻ガシャ`,shortLabel:`复刻`,subLabel:`无偿复刻池`,description:`往期卡池的常规复刻（不含付费限定阶梯池）。`,tier:`sub`,isCore:!1,color:`#b45309`,bg:`#fef3c7`,border:`#fcd34d`,textColor:`#78350f`,order:20},{key:`paid_step`,label:`有偿限定·必得·自选券`,jpName:`有償限定・確定・セレチケ`,shortLabel:`有偿/必得`,subLabel:`衍生付费池`,description:`有偿限定阶梯池、SSR 必得、有利 UP、自选券配套等衍生卡池。`,tier:`sub`,isCore:!1,color:`#64748b`,bg:`#f8fafc`,border:`#cbd5e1`,textColor:`#475569`,order:21},{key:`other`,label:`其他卡池`,jpName:`その他ガシャ関連`,shortLabel:`其他`,subLabel:`未分类卡池`,description:`未归入上述系列的特殊纪念或联动卡池。`,tier:`sub`,isCore:!1,color:`#71717a`,bg:`#f4f4f5`,border:`#d4d4d8`,textColor:`#3f3f46`,order:22}],o=Object.fromEntries(a.map(e=>[e.key,e]));function s(e){return i[e]??{label:e||`通知`,color:`#475569`,bg:`#f1f5f9`,border:`#cbd5e1`}}function c(e){return o[e]??o.other}var l=[{id:`illumination`,name:`イルミネーションスターズ`,cnName:`illumination STARS`,shortName:`illumination STARS`,color:`#eab308`},{id:`lantica`,name:`アンティーカ`,cnName:`L'Antica`,shortName:`L'Antica`,color:`#7c3aed`},{id:`hokura`,name:`放課後クライマックスガールズ`,cnName:`放课后Climax Girls`,shortName:`放课后Climax Girls`,color:`#f97316`},{id:`alstroemeria`,name:`アルストロメリア`,cnName:`ALSTROEMERIA`,shortName:`ALSTROEMERIA`,color:`#ec4899`},{id:`straylight`,name:`ストレイライト`,cnName:`Straylight`,shortName:`Straylight`,color:`#ef4444`},{id:`noctchill`,name:`ノクチル`,cnName:`noctchill`,shortName:`noctchill`,color:`#0ea5e9`},{id:`shhis`,name:`シーズ`,cnName:`SHHis`,shortName:`SHHis`,color:`#10b981`},{id:`cometik`,name:`コメティック`,cnName:`CoMETIK`,shortName:`CoMETIK`,color:`#6366f1`},{id:`staff`,name:`283プロ 事務`,cnName:`283事务所`,shortName:`事务`,color:`#64748b`}],u=Object.fromEntries(l.map(e=>[e.id,e])),d=[{id:`01`,fullName:`櫻木真乃`,givenName:`真乃`,cnName:`樱木真乃`,cnShort:`真乃`,unitId:`illumination`,color:`#ffbad6`},{id:`02`,fullName:`風野灯織`,givenName:`灯織`,cnName:`风野灯织`,cnShort:`灯织`,unitId:`illumination`,color:`#144384`},{id:`03`,fullName:`八宮めぐる`,givenName:`めぐる`,cnName:`八宫巡`,cnShort:`巡`,unitId:`illumination`,color:`#ffe012`},{id:`04`,fullName:`月岡恋鐘`,givenName:`恋鐘`,cnName:`月冈恋钟`,cnShort:`恋钟`,unitId:`lantica`,color:`#f84cad`},{id:`05`,fullName:`田中摩美々`,givenName:`摩美々`,cnName:`田中摩美美`,cnShort:`摩美美`,unitId:`lantica`,color:`#a846fb`},{id:`06`,fullName:`白瀬咲耶`,givenName:`咲耶`,cnName:`白濑咲耶`,cnShort:`咲耶`,unitId:`lantica`,color:`#006047`},{id:`07`,fullName:`三峰結華`,givenName:`結華`,cnName:`三峰结华`,cnShort:`结华`,unitId:`lantica`,color:`#3b91c4`},{id:`08`,fullName:`幽谷霧子`,givenName:`霧子`,cnName:`幽谷雾子`,cnShort:`雾子`,unitId:`lantica`,color:`#d9f2ff`},{id:`09`,fullName:`小宮果穂`,givenName:`果穂`,cnName:`小宫果穗`,cnShort:`果穗`,unitId:`hokura`,color:`#e5461c`},{id:`10`,fullName:`園田智代子`,givenName:`智代子`,cnName:`园田智代子`,cnShort:`智代子`,unitId:`hokura`,color:`#f93b90`},{id:`11`,fullName:`西城樹里`,givenName:`樹里`,cnName:`西城树里`,cnShort:`树里`,unitId:`hokura`,color:`#ffc602`},{id:`12`,fullName:`杜野凛世`,givenName:`凛世`,cnName:`杜野凛世`,cnShort:`凛世`,unitId:`hokura`,color:`#89c3eb`},{id:`13`,fullName:`有栖川夏葉`,givenName:`夏葉`,cnName:`有栖川夏叶`,cnShort:`夏叶`,unitId:`hokura`,color:`#90e667`},{id:`14`,fullName:`大崎甘奈`,givenName:`甘奈`,cnName:`大崎甘奈`,cnShort:`甘奈`,unitId:`alstroemeria`,color:`#f54275`},{id:`15`,fullName:`大崎甜花`,givenName:`甜花`,cnName:`大崎甜花`,cnShort:`甜花`,unitId:`alstroemeria`,color:`#e75bec`},{id:`16`,fullName:`桑山千雪`,givenName:`千雪`,cnName:`桑山千雪`,cnShort:`千雪`,unitId:`alstroemeria`,color:`#fbfafa`},{id:`17`,fullName:`芹沢あさひ`,givenName:`あさひ`,cnName:`芹泽朝日`,cnShort:`朝日`,unitId:`straylight`,color:`#f30100`},{id:`18`,fullName:`黛冬優子`,givenName:`冬優子`,cnName:`黛冬优子`,cnShort:`冬优子`,unitId:`straylight`,color:`#5ce626`},{id:`19`,fullName:`和泉愛依`,givenName:`愛依`,cnName:`和泉爱依`,cnShort:`爱依`,unitId:`straylight`,color:`#ff00ff`},{id:`20`,fullName:`浅倉透`,givenName:`透`,cnName:`浅仓透`,cnShort:`透`,unitId:`noctchill`,color:`#50d0d0`},{id:`21`,fullName:`樋口円香`,givenName:`円香`,cnName:`樋口圆香`,cnShort:`圆香`,unitId:`noctchill`,color:`#be1e3e`},{id:`22`,fullName:`福丸小糸`,givenName:`小糸`,cnName:`福丸小糸`,cnShort:`小糸`,unitId:`noctchill`,color:`#7967c3`},{id:`23`,fullName:`市川雛菜`,givenName:`雛菜`,cnName:`市川雏菜`,cnShort:`雏菜`,unitId:`noctchill`,color:`#ffc639`},{id:`24`,fullName:`七草にちか`,givenName:`にちか`,cnName:`七草日花`,cnShort:`日花`,unitId:`shhis`,color:`#a5cfb6`},{id:`25`,fullName:`緋田美琴`,givenName:`美琴`,cnName:`绯田美琴`,cnShort:`美琴`,unitId:`shhis`,color:`#760e10`},{id:`26`,fullName:`斑鳩ルカ`,givenName:`ルカ`,cnName:`斑鸠路加`,cnShort:`路加`,unitId:`cometik`,color:`#24130d`},{id:`27`,fullName:`鈴木羽那`,givenName:`羽那`,cnName:`铃木羽那`,cnShort:`羽那`,unitId:`cometik`,color:`#e0b5d3`},{id:`28`,fullName:`郁田はるき`,givenName:`はるき`,cnName:`郁田阳希`,cnShort:`阳希`,unitId:`cometik`,color:`#ead7a4`},{id:`91`,fullName:`七草はづき`,givenName:`はづき`,cnName:`七草叶月`,cnShort:`叶月`,unitId:`staff`,color:`#94a3b8`}],f=Object.fromEntries(d.map(e=>[e.fullName,e])),p=/パッケージ\s*販売開始|ガシャメダル\s*販売開始|投票キャンペーン|山分けキャンペーン|開催期間延長|プレゼントキャンペーン|毎日10連ガシャチケットプレゼント|合計\d+連分ガシャが引ける|スタンプ報酬につきまして/,m=/(20\d{2})年(\d{1,2})月(\d{1,2})日[^\d]{0,14}(?:\d{1,2}:\d{2})?\s*[～〜~\-－]\s*(?:(20\d{2})年)?(\d{1,2})月(\d{1,2})日/,h=/(?:((?:P|S)-(?:SSR|SR|UR))\s*(?:サポートアイドル|プロデュースアイドル)?\s*)?(【[^】\n]{1,34}】)\s*([^\s・、。,!！\n「」『』（）()0-9]{1,8}(?:\s+[^\s・、。,!！\n「」『』（）()0-9]{1,6})?)/g,g=[...d].sort((e,t)=>t.fullName.length-e.fullName.length);function _(e,t){return e.includes(t.fullName)?!0:t.givenName===`透`?/(?:^|[\s・＆&,/／〜～「『【（(、])透(?:$|[\s・＆&,/／〜～」』】）)、スタンプガシャPlusがのとはを])/.test(e):e.includes(t.givenName)}function v(e){let t=new Date((e+32400)*1e3),n=t.getUTCFullYear(),r=t.getUTCMonth()+1,i=t.getUTCDate(),a=t.getUTCHours(),o=t.getUTCMinutes(),s=t.getUTCDay(),c=String(r).padStart(2,`0`),l=String(i).padStart(2,`0`),u=i<=10?`early`:i<=20?`mid`:`late`;return{year:n,month:r,day:i,hour:a,minute:o,dow:s,yearMonth:`${n}-${c}`,dateStr:`${n}/${c}/${l}`,decade:u}}function y(e){return e.announceType===`gasha`?!/開催期間延長|スタンプ報酬につきまして/.test(e.title):!(!/ガシャ(?!キ)/.test(e.title)||p.test(e.title))}function b(e){return{isPaid:/有償限定|有償/.test(e),isRerun:/復刻/.test(e),isStepUp:/ステップアップ/.test(e),isTicket:/セレチケ|チケット付き|確定ガシャチケット/.test(e),isRateUp:/SSR\s*[0-9.]+[%％倍]|SSR確定|P-UR|S-UR/.test(e),isCollab:/コラボ/.test(e),isLimited:/期間限定|限定入り/.test(e),isStamp:/スタンプガシャ/.test(e)}}function x(e,t){let n=e.trim(),r=/有償限定/.test(n),i=r||/確定ステップアップ|有利アイドルピックアップ|おすすめアイドルステップアップ|ユニットセレクト|セレチケ付きステップアップ/.test(n);return/HAPPY\s*BIRTHDAY|バースデー/i.test(n)?`birthday`:/1日1回.*無料|無料.*(?:10連|ガシャ)/.test(n)?`free_pull`:/打ち上げガシャ|LIVE.*開催記念ステップアップガシャ|TOUR.*開催記念ステップアップガシャ/i.test(n)?`afterparty`:/コスチュームガシャ|衣装.*ガシャ/.test(n)?`costume`:/ささやきボイス/.test(n)?`whisper`:/コラボ/.test(n)?r?`paid_step`:`collab`:/プレリュードコレクション|プレコレ/.test(n)?i?`paid_step`:`prelude`:/キャスティングコレクション|キャスコレ/.test(n)?/連動/.test(n)?`casting_voice`:i?`paid_step`:`casting`:/トワイライツコレクション|トワコレ/.test(n)?/^(?:SSR\s*\d+倍！\s*|復刻\s*)?トワイライツコレクション/.test(n)?`twilight`:i?`paid_step`:`mix_fest`:/パラレルコレクション|パラコレ/.test(n)?/^(?:復刻\s*)?パラレルコレクション/.test(n)?`parallel`:i?`paid_step`:`mix_fest`:/My\s*Songs?\s*Collection|マイソングスコレクション|マイコレ/i.test(n)?/^(?:復刻\s*)?(?:My\s*Songs?\s*Collection|マイソングスコレクション)/i.test(n)?`my_songs`:i?`paid_step`:`mix_fest`:/REFRAC7IONS/i.test(n)?i?`paid_step`:`refrac7ions`:/特別ピンナップ/.test(n)?i?`paid_step`:`pinup`:/シャイニーエクスパンション/.test(n)?i?`paid_step`:`shiny_exp`:/特別アイドルスタンプ|ワーキングスナップ|シャッフリングアクティビティ|シチュエーションドラマ|シャイニーアクト|シャニマスファンタジー|サマーアイドル/.test(n)?i?`paid_step`:`special_theme`:i?`paid_step`:/復刻/.test(n)?`rerun`:/SSR\s*8\.5倍|SSR\s*2倍|前夜祭|後夜祭/.test(n)&&t===`campaign`?`free_pull`:/期間限定|限定入り/.test(n)?`limited`:/スタンプガシャ/.test(n)||t===`gasha`&&/ガシャ\s*開催/.test(n)&&!/開催記念ステップアップ|MV付き/.test(n)?`regular`:`other`}function ee(e,t){if(!e)return{endDateStr:null,durationDays:null};let n=null,r=/ガシャ開催期間\s*[:：]?\s*/g,i;for(;(i=r.exec(e))!==null;){let t=m.exec(e.slice(i.index+i[0].length,i.index+i[0].length+95));if(t){n=t;break}}if(!n){let t=/(?:^|[\s。！])開催期間\s*[:：]?\s*/g,r;for(;(r=t.exec(e))!==null;){let t=r.index+r[0].length,i=e.slice(Math.max(0,r.index-8),r.index+2);if(/ミッション|受け取り|受取|交換/.test(i))continue;let a=m.exec(e.slice(t,t+95));if(a){n=a;break}}}if(n||=m.exec(e),!n)return{endDateStr:null,durationDays:null};let a=Number(n[1]),o=Number(n[2]),s=Number(n[3]),c=n[4]?Number(n[4]):a,l=Number(n[5]),u=Number(n[6]);if(!c||!l||!u||l>12||u>31)return{endDateStr:null,durationDays:null};let d=`${c}/${String(l).padStart(2,`0`)}/${String(u).padStart(2,`0`)}`,f=Date.UTC(a,o-1,s),p=Date.UTC(c,l-1,u),h=Math.round((p-f)/864e5)+1;if(!Number.isFinite(h)||h<1||h>120){let e=v(t),n=Date.UTC(e.year,e.month-1,e.day),r=Math.round((p-n)/864e5)+1;h=r>=1&&r<=120?r:null}return{endDateStr:d,durationDays:h}}function te(e){let t=e.match(/[～〜]([^～〜]{2,22})[～〜]/);if(t&&!t[1].includes(`【`))return t[1].trim();let n=e.match(/『([^』]{2,26})』/);return n?n[1].trim():null}function ne(e,t,n){let r=[],i=(e,t,n)=>{let i=t.replace(/[\s\u3000]+/g,` `).trim();r.some(e=>e.cardTitle.replace(/[\s\u3000]+/g,` `).trim()===i&&e.idol===n)||r.push({rarity:e,cardTitle:t,idol:n})},a=[e];if(t){let e=t.indexOf(`対象アイドル`),n=t.indexOf(`特別ミッション一覧`);if(e>=0){let r=n>e?Math.min(n+20,e+520):e+520;a.push(t.slice(e,r))}else n>=0&&a.push(t.slice(n,n+650));a.push(t.slice(0,750))}for(let e of a){if(r.length>0&&e===t.slice(0,750))break;h.lastIndex=0;let n;for(;(n=h.exec(e))!==null;){let e=n[1]||``,t=n[2],a=n[3].replace(/\s+/g,``);if(t===`【推しの子】`||t===`【好評開催中！】`)continue;let o=g.find(e=>a.startsWith(e.fullName)||a.startsWith(e.givenName)||a.includes(e.fullName));if(o&&i(e,t,o.fullName),r.length>=6)break}}let o=new Set(r.map(e=>e.idol));if(o.size===0&&n!==`free_pull`&&n!==`costume`&&n!==`afterparty`&&n!==`paid_step`){let t=e.replace(/[\s\u3000]+/g,``);for(let e of g)_(t,e)&&o.add(e.fullName)}if(o.size===0&&(n===`my_songs`||n===`twilight`||n===`parallel`||n===`prelude`)&&t){let e=t.slice(0,260).replace(/[\s\u3000]+/g,``);for(let t of g)_(e,t)&&o.add(t.fullName)}let s=Array.from(o),c=new Set;for(let e of s){let t=f[e];t&&c.add(t.unitId)}return{cards:r,idols:s,units:Array.from(c)}}function re(e,t){let n=[];for(let r of e){if(!y(r))continue;let e=x(r.title,r.announceType),i=b(r.title),a=t[r.id]||r.excerpt||``,o=v(r.openAt),s=ee(a,r.openAt),{cards:l,idols:u,units:d}=ne(r.title,a,e),f=c(e);n.push({item:r,series:e,flags:i,isCore:f.isCore&&!i.isPaid,yearMonth:o.yearMonth,year:o.year,month:o.month,day:o.day,decade:o.decade,openDateStr:o.dateStr,endDateStr:s.endDateStr,durationDays:s.durationDays,cards:l,idols:u,units:d,themeTag:te(r.title)})}return n}function S(e,t){return t===`all`?[...e]:e.filter(e=>e.isCore)}function ie(e,t,n=Math.floor(Date.now()/1e3)){let r=e.filter(e=>e.series===t).sort((e,t)=>e.item.openAt-t.item.openAt),i=[];for(let e of r){let t=i[i.length-1];(!t||e.item.openAt-t.item.openAt>259200)&&i.push(e)}let a=[],o=[];for(let e=1;e<i.length;e+=1){let t=Math.round((i[e].item.openAt-i[e-1].item.openAt)/86400*10)/10;o.push(t),a.push({id:i[e].item.id,dateStr:i[e].openDateStr,title:i[e].item.title,gapDays:t,idols:i[e].idols})}let s=[...o].sort((e,t)=>e-t),c=o.length?Math.round(o.reduce((e,t)=>e+t,0)/o.length*10)/10:null,l=s.length?s[Math.floor(s.length/2)]:null,u=s.length?s[0]:null,f=s.length?s[s.length-1]:null,p=r[0],m=r[r.length-1],h=m?Math.max(0,Math.round((n-m.item.openAt)/86400)):0,g=`single`;m&&(g=c===null?h>90?`dormant`:`single`:h<=Math.max(45,c*1.4)?`active`:h<=Math.max(95,c*2.5)?`slow`:`dormant`);let _={early:0,mid:0,late:0},v=new Map;for(let e of r){_[e.decade]+=1;for(let t of e.idols){let n=v.get(t);n?(n.count+=1,n.lastOpenAt=Math.max(n.lastOpenAt,e.item.openAt)):v.set(t,{count:1,lastOpenAt:e.item.openAt})}}let y=d.slice(0,28).filter(e=>v.has(e.fullName)).length;return{series:t,rawCount:r.length,distinctReleases:i.length,firstOpenAt:p?.item.openAt??0,lastOpenAt:m?.item.openAt??0,firstDateStr:p?.openDateStr??`-`,lastDateStr:m?.openDateStr??`-`,avgGapDays:c,medianGapDays:l,minGapDays:u,maxGapDays:f,daysSinceLast:h,status:g,idolCoverage:y,gapPoints:a,decadeCounts:_,idolCounts:v,recordsAsc:r}}function ae(e,t=Math.floor(Date.now()/1e3)){return a.map(n=>ie(e,n.key,t)).filter(e=>e.rawCount>0)}function C(e,t=`desc`){let n=new Map;for(let t of e){let e=n.get(t.yearMonth);e||(e={yearMonth:t.yearMonth,year:t.year,month:t.month,early:[],mid:[],late:[],total:0},n.set(t.yearMonth,e)),e[t.decade].push(t),e.total+=1}let r=Array.from(n.values()).sort((e,n)=>t===`desc`?n.yearMonth.localeCompare(e.yearMonth):e.yearMonth.localeCompare(n.yearMonth));for(let e of r)e.early.sort((e,t)=>e.item.openAt-t.item.openAt),e.mid.sort((e,t)=>e.item.openAt-t.item.openAt),e.late.sort((e,t)=>e.item.openAt-t.item.openAt);return r}function oe(e){let t=Array.from({length:7},()=>Array(24).fill(0)),n=0,r=0,i=null;for(let a of e){if(a.announceType!==`maintenance`)continue;let e=v(a.openAt);t[e.dow][e.hour]+=1,r+=1,t[e.dow][e.hour]>n&&(n=t[e.dow][e.hour],i={dow:e.dow,hour:e.hour,count:n})}return{grid:t,maxCount:n,total:r,topSlot:i}}function se(e){let t=e=>{let t=String(e??``);return/[",\n\r]/.test(t)?`"${t.replace(/"/g,`""`)}"`:t},n=[`id,openDateJST,yearMonth,decade,endDateJST,durationDays,series,seriesLabel,isCore,isPaid,isRerun,idols,cards,title`];for(let r of e){let e=c(r.series);n.push([r.item.id,r.openDateStr,r.yearMonth,r.decade===`early`?`上旬`:r.decade===`mid`?`中旬`:`下旬`,r.endDateStr??``,r.durationDays??``,r.series,e.shortLabel,r.isCore?`1`:`0`,r.flags.isPaid?`1`:`0`,r.flags.isRerun?`1`:`0`,r.idols.map(T).join(` / `),r.cards.map(e=>`${e.rarity}${e.cardTitle}${T(e.idol)}`).join(` / `),r.item.title].map(t).join(`,`))}return`\uFEFF${n.join(`
`)}\n`}function w(e){return f[e]?.cnShort??f[e]?.givenName??e}function T(e){return f[e]?.cnName??e}function E(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`).replace(/'/g,`&#39;`)}function ce(e,t={}){if(e.length===0)return`<div class="chart-empty">${E(t.emptyText||`暂无数据`)}</div>`;let n=t.height??240,r=Math.max(20,Math.min(44,Math.floor(820/Math.max(1,e.length)))),i=Math.max(460,50+r*e.length),a=i-38-12,o=n-18-42,s=Math.max(1,...e.map(e=>e.total)),c=Math.ceil(s/4),l=c*4,u=[];for(let e=0;e<=4;e+=1){let t=e*c,n=18+o-t/l*o;u.push(`<line x1="38" y1="${n.toFixed(1)}" x2="${i-12}" y2="${n.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="${e===0?``:`3 3`}" />`,`<text x="31" y="${(n+4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${t}</text>`)}let d=Math.max(10,Math.round(r*.66)),f=t.showEvery??(e.length>24?2:1),p=[];return e.forEach((t,i)=>{let s=38+(i+.5)*(a/e.length),c=s-d/2,u=18+o,m=[`${t.label}：共 ${t.total} 条`],h=[];for(let e of t.segments){if(e.value<=0)continue;let t=e.value/l*o;u-=t,m.push(`・${e.label}: ${e.value}`),h.push(`<rect x="${c.toFixed(1)}" y="${u.toFixed(1)}" width="${d}" height="${Math.max(1.5,t).toFixed(1)}" fill="${E(e.color)}" rx="1.5" />`)}let g=Math.max(12,u-4),_=t.shortLabel??t.label,v=i%f===0||i===e.length-1;p.push(`
      <g class="svg-bar-group">
        <title>${E(m.join(`
`))}</title>
        ${h.join(``)}
        ${t.total>0&&r>=24?`<text x="${s.toFixed(1)}" y="${g.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#475569">${t.total}</text>`:``}
        ${v?`<text x="${s.toFixed(1)}" y="${n-14}" text-anchor="middle" font-size="10" fill="#64748b" transform="${e.length>14?`rotate(-32 ${s.toFixed(1)} ${n-14})`:``}">${E(_)}</text>`:``}
      </g>
    `)}),`
    <div class="svg-scroll">
      <svg class="chart-svg" viewBox="0 0 ${i} ${n}" style="${e.length>14?`min-width:${i}px`:`width:100%;height:auto`}" role="img">
        ${u.join(``)}
        ${p.join(``)}
      </svg>
    </div>
  `}function D(e,t,n){if(e.length===0)return`<div class="chart-empty">暂无多期数据可供对比间隔</div>`;let r=Math.max(22,Math.min(48,Math.floor(780/Math.max(1,e.length)))),i=Math.max(460,94+r*e.length),a=i-42-52,o=Math.max(10,t??0,...e.map(e=>e.gapDays)),s=Math.ceil(o/10)*10,c=[];for(let e=0;e<=4;e+=1){let t=Math.round(s*e/4),n=164-t/s*144;c.push(`<line x1="42" y1="${n.toFixed(1)}" x2="${i-52}" y2="${n.toFixed(1)}" stroke="#e2e8f0" stroke-dasharray="${e===0?``:`3 3`}" />`,`<text x="35" y="${(n+4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#64748b">${t}天</text>`)}let l=Math.max(10,Math.round(r*.6)),u=e.map((t,r)=>{let i=42+(r+.5)*(a/e.length),o=i-l/2,c=t.gapDays/s*144,u=164-c,d=t.dateStr.slice(2,7),f=e.length<=16||r%2==0||r===e.length-1;return`
      <g class="svg-bar-group" data-open-notice="${E(t.id)}" style="cursor:pointer">
        <title>${E(`${t.dateStr}｜距上期 +${t.gapDays}天\n${t.label}`)}</title>
        <rect x="${o.toFixed(1)}" y="${u.toFixed(1)}" width="${l}" height="${Math.max(2,c).toFixed(1)}" fill="${E(n)}" fill-opacity="0.88" rx="3" />
        <text x="${i.toFixed(1)}" y="${Math.max(12,u-4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#334155">${Math.round(t.gapDays)}</text>
        ${f?`<text x="${i.toFixed(1)}" y="196" text-anchor="middle" font-size="9.5" fill="#64748b" transform="${e.length>12?`rotate(-30 ${i.toFixed(1)} 196)`:``}">${E(d)}</text>`:``}
      </g>
    `}),d=``;if(t!==null&&t>0){let e=164-t/s*144;d=`
      <line x1="42" y1="${e.toFixed(1)}" x2="${i-52}" y2="${e.toFixed(1)}" stroke="#ef4444" stroke-width="1.6" stroke-dasharray="5 4" />
      <rect x="${i-52+4}" y="${(e-9).toFixed(1)}" width="44" height="18" rx="4" fill="#fef2f2" stroke="#fca5a5" />
      <text x="${i-52+26}" y="${(e+3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#b91c1c">均${t}天</text>
    `}return`
    <div class="svg-scroll">
      <svg class="chart-svg" viewBox="0 0 ${i} 210" style="min-width:${i}px" role="img">
        ${c.join(``)}
        ${u.join(``)}
        ${d}
      </svg>
    </div>
  `}function le(e){if(e.length===0)return`<div class="chart-empty">暂无数据</div>`;let t=Math.max(1,...e.map(e=>e.value)),n=e.reduce((e,t)=>e+t.value,0)||1;return`
    <div class="hbar-list">
      ${e.map(e=>{let r=e.value/t*100,i=(e.value/n*100).toFixed(1);return`
            <div class="hbar-row">
              <div class="hbar-label">${E(e.label)}</div>
              <div class="hbar-track">
                <div class="hbar-fill" style="width:${r.toFixed(1)}%;background:${E(e.color)}"></div>
              </div>
              <div class="hbar-val"><strong>${e.value}</strong> <span>(${i}%)</span></div>
            </div>
          `}).join(``)}
    </div>
  `}function O(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`).replace(/'/g,`&#39;`)}function ue(e,t){return e===`active`?`<span class="status-pill st-active">● 周期稳定 (${t}天前)</span>`:e===`slow`?`<span class="status-pill st-slow">▲ 间隔偏长 (${t}天前)</span>`:e===`dormant`?`<span class="status-pill st-dormant">○ 长期未开 (${t}天前)</span>`:`<span class="status-pill st-single">・ 单期/不定期 (${t}天前)</span>`}function de(e){let t=[];return e.flags.isRerun&&t.push(`<span class="flag-mini fl-rerun">复刻</span>`),e.flags.isPaid&&t.push(`<span class="flag-mini fl-paid">有偿</span>`),e.flags.isCollab&&t.push(`<span class="flag-mini fl-collab">联动</span>`),e.flags.isStepUp&&!e.flags.isPaid&&t.push(`<span class="flag-mini">阶梯</span>`),t.join(``)}function k(e){return e.series===`birthday`?e.cards.length?e.cards.slice(0,2).map(e=>e.cardTitle).join(` `):`HAPPY BIRTHDAY`:e.themeTag?e.cards.length>0&&(e.series===`special_theme`||e.series===`pinup`)?e.cards.slice(0,2).map(e=>e.cardTitle).join(` `)+` · ${e.themeTag}`:e.themeTag:e.cards.length>0?e.cards.slice(0,2).map(e=>e.cardTitle).join(` `):e.item.title.replace(/^(?:有償限定|復刻|期間限定|限定入り)\s*/g,``).replace(/^(?:トワイライツコレクション|パラレルコレクション|プレリュードコレクション|キャスティングコレクション|My\s*Songs?\s*Collection)\s*/i,``).replace(/(?:特別アイドル)?スタンプガシャ(?:Plus)?\s*開催[！!]*$/g,``).replace(/開催[！!]*$/g,``).trim()||e.item.title}function fe(e,t,n){let r=new Blob([t],{type:n}),i=URL.createObjectURL(r),a=document.createElement(`a`);a.href=i,a.download=e,document.body.appendChild(a),a.click(),a.remove(),window.setTimeout(()=>URL.revokeObjectURL(i),1500)}function pe(e){return S(e.allGashaRecords,e.scope).filter(t=>!(e.yearFilter!==`all`&&String(t.year)!==e.yearFilter||e.selectedSeries.size>0&&!e.selectedSeries.has(t.series)||e.idolFilter!==`all`&&!t.idols.includes(e.idolFilter)||e.unitFilter!==`all`&&!t.units.includes(e.unitFilter)))}function me(e,t){let n=S(t.allGashaRecords,t.scope),r=Array.from(new Set(n.map(e=>String(e.year)))).sort((e,t)=>t.localeCompare(e)),i=new Map;for(let e of n)(t.yearFilter===`all`||String(e.year)===t.yearFilter)&&i.set(e.series,(i.get(e.series)??0)+1);let o=a.filter(e=>(i.get(e.key)??0)>0),s=pe(t),c=C(s,t.sortOrder),u=o.map(e=>{let n=i.get(e.key)??0,r=t.selectedSeries.size===0||t.selectedSeries.has(e.key),a=t.selectedSeries.has(e.key);return`
        <div class="series-pill-wrap ${r?``:`dim`} ${a?`focused`:``}">
          <button type="button" class="series-pill" data-cal-toggle="${e.key}" style="--sc:${e.color};background:${e.bg};border-color:${a?e.color:e.border};color:${e.textColor}" title="${O(`${e.label}（${e.jpName}）：点击筛选/取消筛选`)}">
            <span class="s-dot" style="background:${e.color}"></span>
            <span>${O(e.shortLabel)}</span>
            <span class="s-cnt">${n}</span>
          </button>
          <button type="button" class="series-drill-btn" data-cal-drill="${e.key}" title="进入「${O(e.label)}」单系列档案">→</button>
        </div>
      `}).join(``),f=`
    <div class="panel cal-controls">
      <div class="cal-toolbar">
        <div class="seg-group" role="tablist" aria-label="日历视角">
          <button type="button" class="seg-btn ${t.layout===`month`?`active`:``}" data-cal-layout="month">2D 月×上中下旬</button>
          <button type="button" class="seg-btn ${t.layout===`swimlane`?`active`:``}" data-cal-layout="swimlane">2D 系列泳道俯瞰</button>
        </div>
        <div class="seg-group" role="tablist" aria-label="筛选口径">
          <button type="button" class="seg-btn ${t.scope===`core`?`active`:``}" data-cal-scope="core">仅主轴新卡池</button>
          <button type="button" class="seg-btn ${t.scope===`all`?`active`:``}" data-cal-scope="all">全部卡池 (${t.allGashaRecords.length})</button>
        </div>
        <select id="cal-year" class="ctrl-select" aria-label="按年份筛选">
          <option value="all" ${t.yearFilter===`all`?`selected`:``}>全部年份</option>
          ${r.map(e=>`<option value="${e}" ${t.yearFilter===e?`selected`:``}>${e} 年</option>`).join(``)}
        </select>
        <select id="cal-unit" class="ctrl-select" aria-label="按组合筛选">
          <option value="all" ${t.unitFilter===`all`?`selected`:``}>全部组合</option>
          ${l.map(e=>`<option value="${e.id}" ${t.unitFilter===e.id?`selected`:``}>${O(e.shortName)}</option>`).join(``)}
        </select>
        <select id="cal-idol" class="ctrl-select" aria-label="按偶像筛选">
          <option value="all" ${t.idolFilter===`all`?`selected`:``}>全部偶像 (28+1)</option>
          ${d.map(e=>`<option value="${O(e.fullName)}" ${t.idolFilter===e.fullName?`selected`:``}>${O(e.cnName)}（${O(e.fullName)}）</option>`).join(``)}
        </select>
        <button type="button" class="btn btn-sm" id="cal-sort">${t.sortOrder===`desc`?`↓ 最新月份在前`:`↑ 最早月份在前`}</button>
        ${t.selectedSeries.size>0?`<button type="button" class="btn btn-sm" id="cal-reset-series">清除系列筛选</button>`:``}
      </div>
      <div class="legend-grid">${u}</div>
      <div class="cal-summary-line">
        当前显示：<strong>${s.length}</strong> 条 / <strong>${c.length}</strong> 个月（按官服东京时间 JST：上旬 1–10 日・中旬 11–20 日・下旬 21–月末）
        ｜点击系列色签筛选，点右侧「→」进入单系列档案，点击卡片查看日文原文
      </div>
    </div>
  `,p=``;p=s.length===0?`<div class="empty-state"><h3>没有符合条件的卡池</h3><p>请尝试放宽年份、系列或偶像筛选条件。</p></div>`:t.layout===`month`?he(c):ge(s,o.map(e=>e.key),t.selectedSeries,t.sortOrder),e.innerHTML=`${f}${p}`,e.querySelectorAll(`[data-cal-layout]`).forEach(e=>{e.addEventListener(`click`,()=>t.onLayoutChange(e.dataset.calLayout))}),e.querySelectorAll(`[data-cal-scope]`).forEach(e=>{e.addEventListener(`click`,()=>t.onScopeChange(e.dataset.calScope))}),e.querySelector(`#cal-year`)?.addEventListener(`change`,e=>{t.onYearChange(e.target.value)}),e.querySelector(`#cal-unit`)?.addEventListener(`change`,e=>{t.onUnitChange(e.target.value)}),e.querySelector(`#cal-idol`)?.addEventListener(`change`,e=>{t.onIdolChange(e.target.value)}),e.querySelector(`#cal-sort`)?.addEventListener(`click`,()=>t.onSortToggle()),e.querySelector(`#cal-reset-series`)?.addEventListener(`click`,()=>t.onSoloSeries(null)),e.querySelectorAll(`[data-cal-toggle]`).forEach(e=>{e.addEventListener(`click`,()=>t.onToggleSeries(e.dataset.calToggle))}),e.querySelectorAll(`[data-cal-drill]`).forEach(e=>{e.addEventListener(`click`,()=>t.onJumpToSeries(e.dataset.calDrill))}),e.querySelectorAll(`[data-open-notice]`).forEach(e=>{e.addEventListener(`click`,()=>{let n=e.dataset.openNotice;n&&t.onOpenNotice(n)})})}function he(e){let t=e=>e.length===0?`<div class="cal-empty-slot">—</div>`:e.map(e=>{let t=c(e.series),n=e.idols.length>0?e.idols.slice(0,3).map(w).join(`・`)+(e.idols.length>3?` +${e.idols.length-3}`:``):``,r=e.durationDays?`${e.durationDays}天`:``,i=k(e),a=[`[${t.label}] ${e.item.title}`,`期间：${e.openDateStr}${e.endDateStr?` ～ ${e.endDateStr}（${e.durationDays}天）`:``} JST`,e.cards.length?`对象：${e.cards.map(e=>`${e.rarity}${e.cardTitle}${T(e.idol)}`).join(` / `)}`:``].filter(Boolean);return`
          <button type="button" class="cal-chip" data-open-notice="${O(e.item.id)}" style="--sc:${t.color};background:${t.bg};border-color:${t.border}" title="${O(a.join(`
`))}">
            <div class="cal-chip-top">
              <span class="cal-chip-badge" style="background:${t.color};color:#fff">${O(t.shortLabel)}</span>
              <span class="cal-chip-day">${e.month}/${e.day}</span>
              ${r?`<span class="cal-chip-dur">${O(r)}</span>`:``}
              ${de(e)}
            </div>
            <div class="cal-chip-body">
              ${n?`<span class="cal-chip-idols">${O(n)}</span>`:``}
              <span class="cal-chip-title">${O(i)}</span>
            </div>
          </button>
        `}).join(``),n=e.map(e=>`
        <div class="cal-row">
          <div class="cal-month-cell">
            <div class="cm-ym">${e.year}<small>年</small> ${String(e.month).padStart(2,`0`)}<small>月</small></div>
            <div class="cm-total">共 ${e.total} 期</div>
          </div>
          <div class="cal-decade-cell">${t(e.early)}</div>
          <div class="cal-decade-cell">${t(e.mid)}</div>
          <div class="cal-decade-cell">${t(e.late)}</div>
        </div>
      `).join(``);return`
    <div class="panel cal-matrix-wrap">
      <div class="cal-header-row">
        <div class="cal-h-month">年月</div>
        ${r.map(e=>`<div class="cal-h-dec"><strong>${e.label}</strong><span>${e.range}</span></div>`).join(``)}
      </div>
      ${n}
    </div>
  `}function ge(e,t,n,r){let i=t.filter(e=>n.size===0||n.has(e)),a=Array.from(new Set(e.map(e=>e.yearMonth))).sort((e,t)=>r===`desc`?t.localeCompare(e):e.localeCompare(t)),o=r===`desc`?[`late`,`mid`,`early`]:[`early`,`mid`,`late`],s=[];for(let e of a)for(let t of o)s.push({key:`${e}:${t}`,ym:e,decade:t,decShort:t===`early`?`上`:t===`mid`?`中`:`下`});let l=new Map;for(let t of e){let e=`${t.series}|${t.yearMonth}:${t.decade}`,n=l.get(e);n?n.push(t):l.set(e,[t])}return`
    <div class="panel sw-wrap">
      <div class="sw-hint">可横向滚动俯瞰所有系列的排期节奏与更替（点击色块看公告原文，点击左侧系列名进入单系列档案）</div>
      <div class="sw-scroll">
        <table class="sw-table">
          <thead>
            <tr>
              <th rowspan="2" class="sw-corner-th">系列 ＼ 时期</th>
              ${a.map(e=>`<th colspan="3" class="sw-m-th">${O(e.replace(`-`,`/`))}</th>`).join(``)}
            </tr>
            <tr>${s.map(e=>`<th class="sw-d-th">${e.decShort}</th>`).join(``)}</tr>
          </thead>
          <tbody>${i.map(t=>{let n=c(t),r=e.filter(e=>e.series===t).length,i=s.map(e=>{let r=l.get(`${t}|${e.key}`)??[];if(r.length===0)return`<td class="sw-td"></td>`;let i=r[0],a=r.flatMap(e=>e.idols).slice(0,1).map(w).join(``),o=r.map(e=>`${e.openDateStr} ${e.item.title}${e.idols.length?` [${e.idols.map(w).join(`・`)}]`:``}`).join(`
`);return`
            <td class="sw-td sw-hit">
              <button type="button" class="sw-dot-btn" data-open-notice="${O(i.item.id)}" style="background:${n.color}" title="${O(o)}">
                ${r.length>1?r.length:a?O(a.slice(0,2)):`●`}
              </button>
            </td>
          `}).join(``);return`
        <tr>
          <th class="sw-series-th">
            <button type="button" class="sw-series-btn" data-cal-drill="${t}" title="查看「${O(n.label)}」全部历史与节奏统计">
              <span class="s-dot" style="background:${n.color}"></span>
              <span class="sw-s-name">${O(n.shortLabel)}</span>
              <span class="sw-s-cnt">${r}</span>
            </button>
          </th>
          ${i}
        </tr>
      `}).join(``)}</tbody>
        </table>
      </div>
    </div>
  `}function _e(e,t){let n=ae(t.allGashaRecords),r=c(t.activeSeries),i=ie(t.allGashaRecords,t.activeSeries),a=n.map(e=>{let n=c(e.series),r=e.series===t.activeSeries;return`
        <button type="button" class="series-tab-chip ${r?`active`:``}" data-series-pick="${e.series}" style="--sc:${n.color};${r?`background:${n.color};color:#fff;border-color:${n.color}`:`background:${n.bg};color:${n.textColor};border-color:${n.border}`}" title="${O(n.jpName)}">
          ${O(n.shortLabel)} <span>${e.rawCount}</span>
        </button>
      `}).join(``),o=d.slice(0,28).filter(e=>!i.idolCounts.has(e.fullName)),s=d.filter(e=>i.idolCounts.has(e.fullName)).sort((e,t)=>{let n=i.idolCounts.get(e.fullName)?.count??0,r=i.idolCounts.get(t.fullName)?.count??0;return r===n?(i.idolCounts.get(t.fullName)?.lastOpenAt??0)-(i.idolCounts.get(e.fullName)?.lastOpenAt??0):r-n}),l=new Map;for(let e of i.gapPoints)l.set(e.id,e.gapDays);let p=t.sortOrder===`desc`?[...i.recordsAsc].reverse():i.recordsAsc,m=Math.max(1,i.decadeCounts.early+i.decadeCounts.mid+i.decadeCounts.late),h=p.map((e,n)=>{let r=t.sortOrder===`desc`?p.length-n:n+1,i=l.get(e.item.id),a=e.decade===`early`?`上旬`:e.decade===`mid`?`中旬`:`下旬`,o=e.item.listBannerPath||e.item.contentBannerPath||e.item.pickupBannerPath,s=o?`${t.gatewayUrl}/assets/${o.split(`/`).map(encodeURIComponent).join(`/`)}?v=${e.item.updatedAt||0}`:``,c=e.cards.length?e.cards.map(e=>`<span class="card-tag-mini" style="border-left-color:${u[f[e.idol]?.unitId??``]?.color??`#64748b`}">${e.rarity?`<em>${O(e.rarity)}</em>`:``}${O(e.cardTitle)}${O(w(e.idol))}</span>`).join(``):e.idols.map(e=>`<span class="card-tag-mini" style="border-left-color:${u[f[e]?.unitId??``]?.color??`#64748b`}">${O(T(e))}</span>`).join(``);return`
        <article class="sr-item ${s?``:`no-banner`}" data-open-notice="${O(e.item.id)}" role="button" tabindex="0">
          <div class="sr-seq">#${String(r).padStart(2,`0`)}</div>
          <div class="sr-main">
            <div class="card-meta" style="margin-bottom:4px">
              <span class="date-str">${O(e.openDateStr)} <small>${a}</small></span>
              ${e.durationDays?`<span class="tab-mini">持续 ${e.durationDays} 天</span>`:``}
              ${i===void 0?``:`<span class="gap-pill">距上期 +${i}天</span>`}
              ${de(e)}
              <span class="id-tag">#${O(e.item.id)}</span>
            </div>
            <h4 class="sr-title">${O(e.item.title)}</h4>
            ${c?`<div class="sr-cards">${c}</div>`:``}
          </div>
          ${s?`<img class="sr-banner" src="${O(s)}" alt="" loading="lazy" />`:``}
        </article>
      `}).join(``);e.innerHTML=`
    <div class="panel">
      <div class="panel-title">选择单一系列（1D 历史档案）</div>
      <div class="series-picker-row">${a}</div>
    </div>

    <div class="panel sr-hero" style="border-left:5px solid ${r.color}">
      <div class="sr-hero-head">
        <div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <h2 style="margin:0;font-size:20px;color:#0f172a">${O(r.label)}</h2>
            <span class="type-badge" style="background:${r.bg};color:${r.textColor};border-color:${r.border}">${O(r.subLabel)}</span>
            ${ue(i.status,i.daysSinceLast)}
          </div>
          <p style="margin:6px 0 0;font-size:13px;color:#64748b">${O(r.description)}　<small style="color:#94a3b8">官方日文名：${O(r.jpName)}</small></p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-sm" id="sr-to-cal">在日历中查看</button>
          <button type="button" class="btn btn-sm" id="sr-export-csv">导出 CSV</button>
          <button type="button" class="btn btn-sm" id="sr-sort">${t.sortOrder===`desc`?`↓ 最新期在前`:`↑ 从首期正序`}</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-k">累计期数</div>
          <div class="kpi-v">${i.rawCount}<small>期</small></div>
          <div class="kpi-sub">去重后 ${i.distinctReleases} 波次</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">平均间隔</div>
          <div class="kpi-v">${i.avgGapDays??`—`}<small>${i.avgGapDays?`天`:``}</small></div>
          <div class="kpi-sub">中位 ${i.medianGapDays??`—`} / 最短 ${i.minGapDays??`—`} / 最长 ${i.maxGapDays??`—`} 天</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">时间跨度</div>
          <div class="kpi-v kpi-v-sm">${O(i.firstDateStr)}</div>
          <div class="kpi-sub">最新一期：${O(i.lastDateStr)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">偶像覆盖率</div>
          <div class="kpi-v">${i.idolCoverage}<small>/28</small></div>
          <div class="kpi-sub">尚未登场 ${o.length} 人</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-k">旬度分布（上/中/下）</div>
          <div class="kpi-v kpi-v-sm">${i.decadeCounts.early} / ${i.decadeCounts.mid} / ${i.decadeCounts.late}</div>
          <div class="dec-mini-bar">
            <span style="width:${(i.decadeCounts.early/m*100).toFixed(1)}%;background:#0ea5e9" title="上旬 ${i.decadeCounts.early}"></span>
            <span style="width:${(i.decadeCounts.mid/m*100).toFixed(1)}%;background:#8b5cf6" title="中旬 ${i.decadeCounts.mid}"></span>
            <span style="width:${(i.decadeCounts.late/m*100).toFixed(1)}%;background:#ec4899" title="下旬 ${i.decadeCounts.late}"></span>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">发布间隔节奏图（距上一期天数 · 点击柱子直达原文）</div>
      ${D(i.gapPoints.map(e=>({id:e.id,dateStr:e.dateStr,label:`${e.title}${e.idols.length?` (${e.idols.map(w).join(`・`)})`:``}`,gapDays:e.gapDays})),i.avgGapDays,r.color)}
    </div>

    ${s.length>0?`
      <div class="two-col-cards">
        <div class="panel">
          <div class="panel-title">已登场偶像统计（${s.length} 人）</div>
          <div class="idol-chip-wall">
            ${s.map(e=>{let t=i.idolCounts.get(e.fullName);return`<span class="idol-stat-chip" style="border-left-color:${u[e.unitId]?.color??`#64748b`}" title="${O(e.fullName)}">${O(e.cnName)} <strong>×${t.count}</strong></span>`}).join(``)}
          </div>
        </div>
        <div class="panel">
          <div class="panel-title">尚未登场偶像（${o.length} / 28 人）</div>
          ${o.length>0?`<div class="idol-chip-wall">
                  ${o.map(e=>`<span class="idol-stat-chip missing" style="border-left-color:${u[e.unitId]?.color??`#64748b`}" title="${O(e.fullName)}">${O(e.cnName)}</span>`).join(``)}
                </div>`:`<div class="chart-empty" style="color:#059669">全 28 位偶像均已登场！</div>`}
        </div>
      </div>
    `:``}

    <div class="panel">
      <div class="panel-title">全部往期清单（共 ${p.length} 期 · 标题与卡名保留日文原文）</div>
      <div class="sr-list">${h||`<div class="chart-empty">暂无记录</div>`}</div>
    </div>
  `,e.querySelectorAll(`[data-series-pick]`).forEach(e=>{e.addEventListener(`click`,()=>t.onSelectSeries(e.dataset.seriesPick))}),e.querySelector(`#sr-to-cal`)?.addEventListener(`click`,()=>t.onFilterCalendar(t.activeSeries)),e.querySelector(`#sr-sort`)?.addEventListener(`click`,()=>t.onSortToggle()),e.querySelector(`#sr-export-csv`)?.addEventListener(`click`,()=>{let e=se(i.recordsAsc);fe(`shinycolors-gasha-${t.activeSeries}.csv`,e,`text/csv; charset=utf-8`)}),e.querySelectorAll(`[data-open-notice]`).forEach(e=>{e.addEventListener(`click`,()=>{let n=e.dataset.openNotice;n&&t.onOpenNotice(n)})})}var A=[`casting`,`prelude`,`twilight`,`parallel`,`my_songs`,`pinup`,`special_theme`,`limited`,`regular`,`birthday`],j=[`周一`,`周二`,`周三`,`周四`,`周五`,`周六`,`周日`],ve=[1,2,3,4,5,6,0];function ye(e,t){let n=S(t.allGashaRecords,t.scope),r=ae(t.allGashaRecords),a=r.filter(e=>c(e.series).isCore),o=Math.floor(Date.now()/1e3),s=t.allItems.filter(e=>o-e.openAt<=2592e3).length,l=t.allGashaRecords.filter(e=>e.flags.isPaid).length,f=t.allGashaRecords.filter(e=>e.flags.isRerun).length,p=t.allGashaRecords.filter(e=>e.isCore).length,m=t.allItems.map(e=>e.openAt).filter(Boolean),h=m.length?v(Math.min(...m)).dateStr:`—`,g=m.length?v(Math.max(...m)).dateStr:`—`,_=[`casting`,`prelude`,`twilight`,`parallel`,`my_songs`,`pinup`,`special_theme`,`limited`,`regular`,`birthday`,`free_pull`,`refrac7ions`,`collab`],y=new Map;for(let e of n){if(e.year<2024)continue;let t=y.get(e.yearMonth);t||(t=new Map,y.set(e.yearMonth,t)),t.set(e.series,(t.get(e.series)??0)+1)}let b=Array.from(y.entries()).sort((e,t)=>e[0].localeCompare(t[0])).map(([e,t])=>{let n=_.map(e=>({key:e,label:c(e).shortLabel,value:t.get(e)??0,color:c(e).color})).filter(e=>e.value>0),r=Array.from(t.entries()).filter(([e])=>!_.includes(e)).reduce((e,[,t])=>e+t,0);return r>0&&n.push({key:`other`,label:`其他`,value:r,color:`#94a3b8`}),{label:e,shortLabel:e.slice(2),total:n.reduce((e,t)=>e+t.value,0),segments:n}}),x=new Map;for(let e of t.allItems){let t=v(e.openAt).year,n=x.get(t);n||(n=new Map,x.set(t,n)),n.set(e.announceType,(n.get(e.announceType)??0)+1)}let ee=[`campaign`,`gasha`,`maintenance`,`package`,`event`,`event_notice`,`update`,`song_info`,`information`,`problem`,`ticket_v2`],te=Array.from(x.entries()).sort((e,t)=>e[0]-t[0]).map(([e,t])=>{let n=ee.map(e=>({key:e,label:i[e]?.label??e,value:t.get(e)??0,color:i[e]?.color??`#94a3b8`})).filter(e=>e.value>0);return{label:`${e}年`,total:n.reduce((e,t)=>e+t.value,0),segments:n}}),ne=(t.scope===`core`?a:r).map(e=>{let t=Math.max(1,e.decadeCounts.early+e.decadeCounts.mid+e.decadeCounts.late),n=c(e.series),r=e=>{let n=e/t;return`<td class="hm-cell" style="background:rgba(14,165,233,${(.08+n*.72).toFixed(2)});color:${n>=.5?`#ffffff`:`#0f172a`}"><strong>${e}</strong> <small>${Math.round(n*100)}%</small></td>`};return`
      <tr>
        <th class="hm-row-th">
          <button type="button" class="link-btn" data-an-series="${e.series}" title="${O(n.jpName)}">
            <span class="s-dot" style="background:${n.color}"></span>${O(n.shortLabel)}
          </button>
        </th>
        ${r(e.decadeCounts.early)}
        ${r(e.decadeCounts.mid)}
        ${r(e.decadeCounts.late)}
        <td class="hm-total">${e.rawCount}</td>
      </tr>
    `}),re=(t.scope===`core`?a:r).sort((e,t)=>t.rawCount-e.rawCount).map(e=>{let t=c(e.series);return`
        <tr>
          <th>
            <button type="button" class="link-btn" data-an-series="${e.series}" title="${O(t.jpName)}">
              <span class="s-dot" style="background:${t.color}"></span>${O(t.shortLabel)}
            </button>
          </th>
          <td class="num"><strong>${e.rawCount}</strong></td>
          <td class="num">${e.avgGapDays===null?`—`:`${e.avgGapDays}天`}</td>
          <td class="num">${e.minGapDays===null?`—`:`${e.minGapDays}〜${e.maxGapDays}天`}</td>
          <td class="num">${O(e.firstDateStr)}</td>
          <td class="num">${O(e.lastDateStr)}</td>
          <td class="num">${e.idolCoverage}/28</td>
          <td>${ue(e.status,e.daysSinceLast)}</td>
        </tr>
      `}),ie=S(t.allGashaRecords,`core`),C=d.map(e=>{let t=new Map,n=0,r=0;for(let i of ie)A.includes(i.series)&&i.idols.includes(e.fullName)&&(t.set(i.series,(t.get(i.series)??0)+1),n+=1,r=Math.max(r,i.item.openAt));return{idol:e,counts:t,total:n,lastOpenAt:r}});t.matrixSort===`total`?C.sort((e,t)=>t.total-e.total||t.lastOpenAt-e.lastOpenAt):t.matrixSort===`oldest`&&C.sort((e,t)=>(e.lastOpenAt||0)-(t.lastOpenAt||0));let w=A.map(e=>{let t=c(e);return`<th class="im-col-th" title="${O(`${t.label}（${t.jpName}）`)}"><span style="border-bottom:3px solid ${t.color};padding-bottom:2px">${O(t.shortLabel)}</span></th>`}).join(``),E=C.map(({idol:e,counts:t,total:n,lastOpenAt:r})=>{let i=u[e.unitId]?.color??`#64748b`,a=r?Math.max(0,Math.round((o-r)/86400)):null,s=A.map(n=>{let r=t.get(n)??0;if(r===0)return`<td class="im-td zero">·</td>`;let i=c(n),a=Math.min(.95,.22+r*.18).toFixed(2);return`<td class="im-td hit" style="background:${i.color}33;color:${i.textColor};box-shadow:inset 0 0 0 1px ${i.color}${Math.round(Number(a)*255).toString(16).padStart(2,`0`)}" title="${O(`${e.cnName} × ${i.label}：${r} 次`)}"><strong>${r}</strong></td>`}).join(``);return`
        <tr>
          <th class="im-name-th">
            <button type="button" class="link-btn" data-an-idol="${O(e.fullName)}" title="在日历中筛选 ${O(e.cnName)}（${O(e.fullName)}）">
              <span class="u-bar" style="background:${i}"></span>${O(e.cnName)}
            </button>
          </th>
          ${s}
          <td class="im-td num"><strong>${n}</strong></td>
          <td class="im-td num">${a===null?`—`:`${a}天`}</td>
        </tr>
      `}).join(``),D=new Map;for(let e of t.allItems)D.set(e.announceType,(D.get(e.announceType)??0)+1);let de=Array.from(D.entries()).sort((e,t)=>t[1]-e[1]).map(([e,t])=>({key:e,label:i[e]?.label??e,value:t,color:i[e]?.color??`#64748b`})),k=oe(t.allItems),pe=Array.from({length:24},(e,t)=>t).filter(e=>k.grid.some(t=>t[e]>0)),me=k.total===0?`<div class="chart-empty">暂无维护公告数据</div>`:`
        <div class="svg-scroll">
          <table class="hm-table compact">
            <thead>
              <tr>
                <th>星期＼时</th>
                ${pe.map(e=>`<th>${String(e).padStart(2,`0`)}</th>`).join(``)}
              </tr>
            </thead>
            <tbody>
              ${ve.map((e,t)=>{let n=pe.map(n=>{let r=k.grid[e][n];if(r===0)return`<td class="mh-cell zero"></td>`;let i=r/Math.max(1,k.maxCount);return`<td class="mh-cell" style="background:rgba(124,58,237,${(.14+i*.82).toFixed(2)});color:${i>.5?`#fff`:`#2e1065`}" title="${j[t]} ${n}:00 JST：${r} 次">${r}</td>`}).join(``);return`<tr><th>${j[t]}</th>${n}</tr>`}).join(``)}
            </tbody>
          </table>
        </div>
        ${k.topSlot?`<div class="sub-note">最高频维护时段：<strong>${j[ve.indexOf(k.topSlot.dow)]} ${String(k.topSlot.hour).padStart(2,`0`)}:00 JST</strong>（${k.topSlot.count} 次 / 共 ${k.total} 次）</div>`:``}
      `;e.innerHTML=`
    <div class="panel an-top-bar">
      <div>
        <h2 style="margin:0;font-size:19px;color:#0f172a">统计分析总览</h2>
        <div style="font-size:12.5px;color:#64748b;margin-top:2px">归档跨度：${O(h)} ～ ${O(g)} JST（基于全部 ${t.allItems.length} 条官方公告实时计算）</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
        <div class="seg-group">
          <button type="button" class="seg-btn ${t.scope===`core`?`active`:``}" data-an-scope="core">仅主轴新卡池</button>
          <button type="button" class="seg-btn ${t.scope===`all`?`active`:``}" data-an-scope="all">全部卡池 (${t.allGashaRecords.length})</button>
        </div>
        <button type="button" class="btn btn-sm" id="an-export-csv">导出 CSV</button>
        <button type="button" class="btn btn-sm" id="an-export-json">导出 JSON</button>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-k">归档公告总数</div>
        <div class="kpi-v">${t.allItems.length}<small>条</small></div>
        <div class="kpi-sub">近 30 天新增 +${s} 条</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">卡池相关公告</div>
        <div class="kpi-v">${t.allGashaRecords.length}<small>条</small></div>
        <div class="kpi-sub">主轴新登场 ${p} 期</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">有偿限定占比</div>
        <div class="kpi-v">${t.allGashaRecords.length?Math.round(l/t.allGashaRecords.length*100):0}<small>%</small></div>
        <div class="kpi-sub">有偿池 ${l} / 复刻 ${f} 条</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">收录卡池系列</div>
        <div class="kpi-v">${a.length}<small>主轴</small></div>
        <div class="kpi-sub">含派生共 ${r.length} 类</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-k">维护记录总数</div>
        <div class="kpi-v">${k.total}<small>次</small></div>
        <div class="kpi-sub">自 2018 年起官方全量</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">月度卡池系列构成趋势（2024–至今｜${t.scope===`core`?`仅主轴新卡池`:`全部卡池`}）</div>
      ${ce(b,{height:260,showEvery:b.length>26?2:1})}
      <div class="mini-legend">
        ${_.map(e=>{let t=c(e);return`<span><i style="background:${t.color}"></i>${O(t.shortLabel)}</span>`}).join(``)}
      </div>
    </div>

    <div class="two-col-cards">
      <div class="panel">
        <div class="panel-title">上旬 / 中旬 / 下旬 排期偏好热力表（JST）</div>
        <div class="svg-scroll">
          <table class="hm-table">
            <thead>
              <tr><th>系列</th><th>上旬 (1–10)</th><th>中旬 (11–20)</th><th>下旬 (21–末)</th><th>合计</th></tr>
            </thead>
            <tbody>${ne.join(``)}</tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title">年度公告总数演变（2018–至今）</div>
        ${ce(te,{height:245,showEvery:1})}
      </div>
    </div>

    <div class="panel">
      <div class="panel-title">全系列排期节奏与空窗对比（点击系列名进入 1D 档案）</div>
      <div class="svg-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>系列</th>
              <th class="num">期数</th>
              <th class="num">平均间隔</th>
              <th class="num">最短〜最长</th>
              <th class="num">首期日期</th>
              <th class="num">最新日期</th>
              <th class="num">覆盖率</th>
              <th>当前状态</th>
            </tr>
          </thead>
          <tbody>${re.join(``)}</tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head-flex">
        <div class="panel-title" style="margin:0">偶像 × 主轴系列登场矩阵（点击偶像名跳回日历筛选）</div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${t.matrixSort===`unit`?`active`:``}" data-im-sort="unit">按组合排序</button>
          <button type="button" class="seg-btn ${t.matrixSort===`total`?`active`:``}" data-im-sort="total">按总次数</button>
          <button type="button" class="seg-btn ${t.matrixSort===`oldest`?`active`:``}" data-im-sort="oldest">按最久未出</button>
        </div>
      </div>
      <div class="svg-scroll" style="margin-top:10px">
        <table class="im-table">
          <thead>
            <tr>
              <th class="im-name-th">偶像</th>
              ${w}
              <th class="im-col-th">合计</th>
              <th class="im-col-th">距上次</th>
            </tr>
          </thead>
          <tbody>${E}</tbody>
        </table>
      </div>
    </div>

    <div class="two-col-cards">
      <div class="panel">
        <div class="panel-title">全部公告分类占比（共 ${t.allItems.length} 条）</div>
        ${le(de)}
      </div>
      <div class="panel">
        <div class="panel-title">维护公告星期 × 时段热力图（JST）</div>
        ${me}
      </div>
    </div>
  `,e.querySelectorAll(`[data-an-scope]`).forEach(e=>{e.addEventListener(`click`,()=>t.onScopeChange(e.dataset.anScope))}),e.querySelectorAll(`[data-im-sort]`).forEach(e=>{e.addEventListener(`click`,()=>t.onMatrixSortChange(e.dataset.imSort))}),e.querySelectorAll(`[data-an-series]`).forEach(e=>{e.addEventListener(`click`,()=>t.onJumpToSeries(e.dataset.anSeries))}),e.querySelectorAll(`[data-an-idol]`).forEach(e=>{e.addEventListener(`click`,()=>t.onJumpToIdolCalendar(e.dataset.anIdol||`all`))}),e.querySelector(`#an-export-csv`)?.addEventListener(`click`,()=>{fe(`shinycolors-gasha-${t.scope}.csv`,se(n),`text/csv; charset=utf-8`)}),e.querySelector(`#an-export-json`)?.addEventListener(`click`,()=>{let e=n.map(e=>({id:e.item.id,title:e.item.title,series:e.series,seriesLabel:c(e.series).label,openDateJST:e.openDateStr,yearMonth:e.yearMonth,decade:e.decade,endDateJST:e.endDateStr,durationDays:e.durationDays,flags:e.flags,idols:e.idols.map(T),idolsJp:e.idols,cards:e.cards.map(e=>({...e,idolCn:T(e.idol)}))}));fe(`shinycolors-gasha-${t.scope}.json`,JSON.stringify(e,null,2),`application/json; charset=utf-8`)})}var M=60,be=`sczh:noticesSite:gatewayUrl`;function xe(){let t=new URLSearchParams(location.search).get(`gateway`);if(t&&/^https?:\/\//i.test(t.trim()))return t.trim().replace(/\/+$/,``);try{let e=localStorage.getItem(be);if(e&&/^https?:\/\//i.test(e.trim()))return e.trim().replace(/\/+$/,``)}catch{}return e}var N={gatewayUrl:xe(),activeView:`timeline`,items:[],catalogUpdatedAt:``,loadingCatalog:!0,catalogError:null,searchTexts:{},searchIndexLoaded:!1,searchIndexLoading:!1,gashaRecords:[],gashaRecordMap:new Map,activeTab:`all`,activeType:`all`,sortOrder:`desc`,query:``,visibleLimit:M,selectedId:null,articleHtmlCache:new Map,articleLoading:!1,articleError:null,gashaScope:`core`,calLayout:`month`,calYear:`all`,calSelectedSeries:new Set,calIdol:`all`,calUnit:`all`,calSortOrder:`desc`,activeSeries:`casting`,seriesSortOrder:`desc`,matrixSort:`unit`,bridgeAvailable:!1,bridgeVersion:``,gameTabPong:null,syncPanelOpen:!1,syncState:null,activeSyncRequestId:null,toastText:null};function Se(){let e=re(N.items,N.searchTexts);N.gashaRecords=e,N.gashaRecordMap=new Map(e.map(e=>[e.item.id,e]))}function P(e,t=!0){if(N.activeView=e,t&&!N.selectedId){let t=e===`timeline`?location.pathname+location.search:e===`series`?`#view=series&s=${N.activeSeries}`:`#view=${e}`;history.replaceState(null,``,t)}$(),window.scrollTo({top:0,behavior:`auto`})}function Ce(){let e=location.hash;if(!e||e.startsWith(`#notice=`))return;let t=new URLSearchParams(e.slice(1)),n=t.get(`view`);(n===`calendar`||n===`series`||n===`analytics`||n===`timeline`)&&(N.activeView=n);let r=t.get(`s`);r&&(N.activeSeries=r)}var F=null,I=null;function L(e,t=3600){N.toastText=e,F&&window.clearTimeout(F),ze(),F=window.setTimeout(()=>{N.toastText=null,ze()},t)}function R(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`).replace(/'/g,`&#39;`)}function z(e){if(!e||!Number.isFinite(e))return`日期未知`;let t=new Date((e+32400)*1e3);return`${t.getUTCFullYear()}/${String(t.getUTCMonth()+1).padStart(2,`0`)}/${String(t.getUTCDate()).padStart(2,`0`)} ${String(t.getUTCHours()).padStart(2,`0`)}:${String(t.getUTCMinutes()).padStart(2,`0`)}`}function B(e){if(!e||!Number.isFinite(e))return{key:`unknown`,label:`日期未知`};let t=new Date((e+32400)*1e3),n=t.getUTCFullYear(),r=String(t.getUTCMonth()+1).padStart(2,`0`);return{key:`${n}-${r}`,label:`${n}年${Number(r)}月`}}function we(e){if(!e||e.startsWith(`1970-`))return`未同步`;let t=new Date(e);return Number.isNaN(t.getTime())?e:t.toLocaleString()}function Te(e){let t=new DOMParser().parseFromString(`<div id="__r__">${e}</div>`,`text/html`),n=t.getElementById(`__r__`)??t.body;return n.querySelectorAll(`script, noscript, iframe, object, embed, meta, base`).forEach(e=>{e.remove()}),n.querySelectorAll(`*`).forEach(e=>{for(let t of Array.from(e.attributes)){let n=t.name.toLowerCase(),r=t.value;(n.startsWith(`on`)||(n===`href`||n===`src`||n===`action`)&&/^\s*javascript:/i.test(r))&&e.removeAttribute(t.name)}if(e.tagName===`A`){let t=e.getAttribute(`href`)||``;/^https?:\/\//i.test(t)&&(e.setAttribute(`target`,`_blank`),e.setAttribute(`rel`,`noopener noreferrer`))}}),n.innerHTML}function Ee(e){return e.trim().toLowerCase().split(/\s+/).filter(Boolean)}function De(e,t){let n=R(e);if(t.length===0)return n;let r=t.map(e=>e.replace(/[.*+?^${}()|[\]\\]/g,`\\$&`)).filter(Boolean);if(r.length===0)return n;let i=RegExp(`(${r.join(`|`)})`,`gi`);return n.replace(i,`<mark>$1</mark>`)}function Oe(e,t){let n=N.searchTexts[e.id]||e.excerpt||``;if(!n)return``;if(t.length===0)return n.slice(0,140);let r=n.toLowerCase(),i=-1;for(let e of t){let t=r.indexOf(e);t>=0&&(i<0||t<i)&&(i=t)}if(i<0)return n.slice(0,140);let a=Math.max(0,i-36),o=Math.min(n.length,a+150);return`${a>0?`…`:``}${n.slice(a,o)}${o<n.length?`…`:``}`}function V(){let e=Ee(N.query),t=N.items.filter(t=>{if(N.activeTab!==`all`&&!t.tabs.includes(N.activeTab)||N.activeType!==`all`&&t.announceType!==N.activeType)return!1;if(e.length>0){let n=z(t.openAt),r=N.searchTexts[t.id]||t.excerpt||``,i=s(t.announceType).label,a=`${t.id} ${t.title} ${n} ${i} ${t.announceType} ${r}`.toLowerCase();for(let t of e)if(!a.includes(t))return!1}return!0});return N.sortOrder===`asc`?[...t].reverse():t}async function H(e=!1){let t=N.items.length;N.loadingCatalog=!0,N.catalogError=null,X();try{let n=e?`${N.gatewayUrl}/api/announces/catalog?_=${Date.now()}`:`${N.gatewayUrl}/api/announces/catalog`,r=await fetch(n,{cache:e?`no-store`:`default`});if(!r.ok)throw Error(`HTTP ${r.status}`);let i=await r.json();return N.items=Array.isArray(i.items)?i.items:[],N.catalogUpdatedAt=i.updatedAt||``,Se(),N.loadingCatalog=!1,$(),je(),N.items.length-t}catch(e){return N.loadingCatalog=!1,N.catalogError=e instanceof Error?e.message:String(e),$(),0}}async function U(e=!1){if(!N.searchIndexLoading&&(!N.searchIndexLoaded||e)){N.searchIndexLoading=!0;try{let t=e?`${N.gatewayUrl}/api/announces/search-index?_=${Date.now()}`:`${N.gatewayUrl}/api/announces/search-index`,n=await fetch(t,{cache:e?`no-store`:`default`});if(!n.ok)throw Error(`HTTP ${n.status}`);let r=await n.json();r&&r.texts&&typeof r.texts==`object`&&(N.searchTexts=r.texts,N.searchIndexLoaded=!0,Se())}catch{}finally{N.searchIndexLoading=!1,(N.query.trim()||N.activeView!==`timeline`||N.items.length>0)&&$()}}}async function ke(){N.articleHtmlCache.clear();let e=await H(!0);if(await U(!0),N.catalogError)L(`刷新 R2 失败：${N.catalogError}`);else{let t=e>0?`（新增 +${e} 条）`:``;L(`R2 已同步：共 ${N.items.length} 条公告${t}`)}}async function W(e){let t=N.items.find(t=>t.id===e);if(t){if(N.selectedId=e,N.articleError=null,location.hash!==`#notice=${e}`&&history.replaceState(null,``,`#notice=${e}`),N.articleHtmlCache.get(e)!==void 0)N.articleLoading=!1,Z();else{N.articleLoading=!0,Z();try{let n=t.htmlPath.split(`/`).map(e=>encodeURIComponent(e)).join(`/`),r=`${N.gatewayUrl}/assets/${n}?v=${t.updatedAt||0}`,i=await fetch(r);if(!i.ok)throw Error(`HTTP ${i.status}`);let a=Te(await i.text());N.articleHtmlCache.set(e,a),N.articleLoading=!1}catch(e){N.articleLoading=!1,N.articleError=e instanceof Error?e.message:String(e)}Z()}}}function Ae(){if(N.selectedId=null,N.articleLoading=!1,N.articleError=null,location.hash.startsWith(`#notice=`)){let e=N.activeView===`timeline`?location.pathname+location.search:N.activeView===`series`?`#view=series&s=${N.activeSeries}`:`#view=${N.activeView}`;history.replaceState(null,``,e)}Z()}function je(){let e=location.hash.match(/^#notice=(\d+)$/);e&&N.items.some(t=>t.id===e[1])&&N.selectedId!==e[1]?W(e[1]):location.hash.startsWith(`#view=`)&&(Ce(),$())}function G(e,n={}){let r=`req-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;return window.postMessage({channel:t,from:`notice-site`,kind:e,requestId:r,...n},`*`),r}function K(){G(`hello`),G(`ping`)}function Me(e){if(!N.bridgeAvailable){N.syncPanelOpen=!0,Y(),L(`未检测到维护者脚本，请先安装最新版 ShinyColors-zh-admin.user.js`);return}N.syncPanelOpen=!0;let t=G(`start`,{mode:e});N.activeSyncRequestId=t,N.syncState={requestId:t,status:`running`,mode:e,pct:1,label:`已发送指令到游戏页，等待官服响应...`,logs:[],ts:Date.now()},Y(),J()}function Ne(){G(`abort`)}window.addEventListener(`message`,e=>{if(e.source!==window)return;let t=e.data;if(t&&t.channel===`sczh-notice-sync-v1`&&t.from===`admin-script`){if(t.kind===`bridge-ready`){let e=t.payload;N.bridgeAvailable=!!e?.available,N.bridgeVersion=e?.adminVersion||``,N.bridgeAvailable&&G(`ping`),J(),Y()}else if(t.kind===`pong`)N.bridgeAvailable=!0,N.gameTabPong=t.payload,J(),Y();else if(t.kind===`state`){let e=t.payload;if(!e||typeof e!=`object`)return;N.activeSyncRequestId&&e.requestId!==N.activeSyncRequestId&&(N.activeSyncRequestId=e.requestId);let n=N.syncState?.status;N.syncState=e,N.syncPanelOpen=!0,Y(),J(),n!==`done`&&e.status===`done`?ke():n!==`error`&&e.status===`error`&&e.error&&L(`官服同步失败：${e.error}`,5e3)}}}),window.addEventListener(`focus`,()=>{N.bridgeAvailable&&G(`ping`)}),window.addEventListener(`hashchange`,je),window.addEventListener(`keydown`,e=>{e.key===`Escape`&&N.selectedId&&Ae()});function Pe(){let e=document.getElementById(`app`);e&&e.dataset.mounted!==`1`&&(e.dataset.mounted=`1`,e.innerHTML=`
    <header class="topbar" id="topbar"></header>
    <div id="wide-view-wrap" class="wide-shell" style="display:none">
      <div id="wide-sync-slot"></div>
      <div id="wide-view-root"></div>
    </div>
    <div class="shell" id="timeline-shell">
      <aside class="sidebar" id="sidebar"></aside>
      <main class="main-col">
        <div id="sync-banner-slot"></div>
        <section class="controls-card" id="controls"></section>
        <section id="timeline-root"></section>
      </main>
    </div>
    <div id="modal-slot"></div>
    <div id="toast-slot"></div>
  `)}function Fe(){return N.gameTabPong?Date.now()-N.gameTabPong.ts<12e4:!1}function Ie(){let e=document.getElementById(`topbar`);if(!e)return;let t=Math.ceil(e.getBoundingClientRect().height);t>0&&document.documentElement.style.setProperty(`--topbar-h`,`${t}px`)}var q=null;function J(){let e=document.getElementById(`topbar`);if(!e)return;let t=Fe(),n=t&&N.gameTabPong?.ready,r=n?`游戏页已连接`:t?`游戏页加载中`:N.bridgeAvailable?`未检测到游戏页`:`R2 公开浏览模式`,i=N.syncState?.status===`running`,a=[{key:`timeline`,label:`公告列表`,badge:N.items.length?String(N.items.length):void 0},{key:`calendar`,label:`系列日历`,badge:`2D`},{key:`series`,label:`系列档案`,badge:`1D`},{key:`analytics`,label:`统计分析`}];e.innerHTML=`
    <div class="topbar-inner">
      <div class="brand">
        <img class="brand-icon" src="https://shinycolors.enza.fun/icon_192x192.png" alt="SC" />
        <div>
          <h1 class="brand-title">闪耀色彩 公告归档与卡池日历</h1>
          <p class="brand-sub">保留官方日文原文 · 上中下旬 2D 系列日历 · 统计分析 · 283 Studio R2</p>
        </div>
      </div>
      <div class="topbar-actions">
        <span class="pill-status ${n?`online`:``}" title="${N.bridgeAvailable?`维护者脚本 ${N.bridgeVersion||`已就绪`}`:`安装维护者脚本并打开游戏页即可在站内一键直采官服新公告`}">
          <span class="dot"></span>${R(r)}
        </span>
        <button type="button" class="btn btn-sm" id="btn-refresh-r2">刷新 R2</button>
        <button type="button" class="btn btn-sm btn-primary" id="btn-open-sync" ${i?`disabled`:``}>
          ${i?`同步中...`:`同步官服公告`}
        </button>
        <a class="btn btn-sm" href="../" title="返回 ShinyColors-zh 汉化脚本安装页">汉化主页</a>
      </div>
    </div>
    <nav class="view-nav-bar" aria-label="视图切换">
      <div class="view-nav-inner">
        ${a.map(e=>`
              <button type="button" class="view-nav-btn ${N.activeView===e.key?`active`:``}" data-view="${e.key}">
                <span>${R(e.label)}</span>
                ${e.badge?`<span class="vn-badge">${R(e.badge)}</span>`:``}
              </button>
            `).join(``)}
        ${N.searchIndexLoading?`<span class="nav-index-hint">正在加载全文索引与解析卡池…</span>`:N.searchIndexLoaded?`<span class="nav-index-hint ok">全文与卡池已解析（${N.gashaRecords.length} 条卡池公告）</span>`:``}
      </div>
    </nav>
  `,Ie(),!q&&typeof ResizeObserver==`function`&&(q=new ResizeObserver(()=>Ie()),q.observe(e)),e.querySelector(`#btn-refresh-r2`)?.addEventListener(`click`,()=>{ke()}),e.querySelector(`#btn-open-sync`)?.addEventListener(`click`,()=>{N.syncPanelOpen=!N.syncPanelOpen,K(),Y()}),e.querySelectorAll(`[data-view]`).forEach(e=>{e.addEventListener(`click`,()=>{P(e.dataset.view)})})}function Le(){let e=document.getElementById(`sidebar`);if(!e)return;let t={all:N.items.length};for(let e of n)e.key!==`all`&&(t[e.key]=N.items.filter(t=>t.tabs.includes(e.key)).length);let r=V(),i=new Map;for(let e of r){let t=B(e.openAt),n=i.get(t.key);n?n.count+=1:i.set(t.key,{label:t.label,count:1})}e.innerHTML=`
    <div class="panel">
      <h2 class="panel-title">官方大类</h2>
      <div class="tab-list">${n.map(e=>`
      <button type="button" class="tab-btn ${N.activeTab===e.key?`active`:``}" data-tab="${e.key}">
        <span class="tab-names">
          <span class="tab-jp">${R(e.label)}</span>
          <span class="tab-zh">${R(e.subLabel)}</span>
        </span>
        <span class="tab-count">${t[e.key]??0}</span>
      </button>
    `).join(``)}</div>
    </div>
    <div class="panel month-panel">
      <h2 class="panel-title">按月快速跳转</h2>
      <div class="month-list">
        ${Array.from(i.entries()).map(([e,t])=>`
        <button type="button" class="month-link" data-month="${e}">
          <span>${R(t.label)}</span>
          <span class="m-cnt">${t.count}</span>
        </button>
      `).join(``)||`<div style="font-size:12px;color:#94a3b8;padding:4px 6px;">暂无归档月份</div>`}
      </div>
    </div>
  `,e.querySelectorAll(`[data-tab]`).forEach(e=>{e.addEventListener(`click`,()=>{N.activeTab=e.dataset.tab,N.visibleLimit=M,$()})}),e.querySelectorAll(`[data-month]`).forEach(e=>{e.addEventListener(`click`,()=>{let t=e.dataset.month;if(!t)return;let n=V().findIndex(e=>B(e.openAt).key===t);n>=N.visibleLimit&&(N.visibleLimit=n+M,X()),document.getElementById(`month-${t}`)?.scrollIntoView({behavior:`smooth`,block:`start`})})})}function Y(){let e=document.getElementById(N.activeView===`timeline`?`sync-banner-slot`:`wide-sync-slot`),t=document.getElementById(N.activeView===`timeline`?`wide-sync-slot`:`sync-banner-slot`);if(t&&(t.innerHTML=``),!e)return;if(!N.syncPanelOpen&&N.syncState?.status!==`running`){e.innerHTML=``;return}let n=Fe(),r=N.gameTabPong,i=N.syncState,a=i?.status===`running`,o=(i?.logs??[]).slice(-40).map(e=>`<div class="sync-log-row lv-${R(e.level)}"><span class="t">[${R(e.time)}]</span>${R(e.text)}</div>`).join(``);e.innerHTML=`
    <div class="sync-banner">
      <div class="sync-banner-head">
        <div>
          <div class="sync-banner-title">官服公告直采同步（R2：${R(N.gatewayUrl)}）</div>
          <div style="font-size:12px;color:#94a3b8;margin-top:2px;">
            ${n&&r?.ready?`已通过维护者脚本 v${R(r.adminVersion)} 直连游戏页${r.hasToken?` · ADMIN_TOKEN 已就绪`:` · 尚未配置 ADMIN_TOKEN`}`:N.bridgeAvailable?`已检测到维护者脚本，但尚未收到已登录游戏页响应。请打开并进入 shinycolors.enza.fun 主页后点「重新检测」。`:`普通访客可点右上角「刷新 R2」拉取最新归档；维护者安装最新版 ShinyColors-zh-admin.user.js 并保持游戏页登录即可在此一键同步。`}
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          <button type="button" class="btn btn-sm" id="sync-ping">重新检测游戏页</button>
          <button type="button" class="btn btn-sm btn-primary" id="sync-inc" ${a||!n||!r?.ready?`disabled`:``}>增量同步最新</button>
          <button type="button" class="btn btn-sm btn-pink" id="sync-full" ${a||!n||!r?.ready?`disabled`:``}>全量拉取历史</button>
          ${a?`<button type="button" class="btn btn-sm btn-danger" id="sync-abort">停止</button>`:``}
          <button type="button" class="btn btn-sm" id="sync-close">收起</button>
        </div>
      </div>

      ${n?``:`<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
              <a class="btn btn-sm" href="https://shinycolors.enza.fun/home" target="_blank" rel="noopener noreferrer">打开游戏主页</a>
              <a class="btn btn-sm" href="../ShinyColors-zh-admin.user.js" target="_blank" rel="noopener noreferrer">安装/更新维护者脚本</a>
            </div>`}

      ${i?`<div style="margin-top:10px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;">
                <span>${R(i.label)}</span>
                <span style="font-weight:700;color:#38bdf8;">${Math.max(0,Math.min(100,Math.round(i.pct)))}%</span>
              </div>
              <div class="sync-track"><div class="sync-fill" style="width:${Math.max(0,Math.min(100,Math.round(i.pct)))}%"></div></div>
              ${i.summary?`<div style="font-size:12px;color:#94a3b8;margin-bottom:8px;">
                      扫描 ${i.summary.discoveredTotal} 条｜新增 +${i.summary.archivedNotices}｜更新 ${i.summary.updatedNotices}｜配图 +${i.summary.uploadedBanners+i.summary.uploadedInlineImages}｜跳过 ${i.summary.skippedNotices}｜失败 ${i.summary.failedNotices}
                    </div>`:``}
              ${o?`<div class="sync-logs" id="sync-logs-box">${o}</div>`:``}
            </div>`:``}
    </div>
  `,e.querySelector(`#sync-ping`)?.addEventListener(`click`,()=>{K(),L(`正在检测已登录的游戏页...`)}),e.querySelector(`#sync-inc`)?.addEventListener(`click`,()=>Me(`incremental`)),e.querySelector(`#sync-full`)?.addEventListener(`click`,()=>{window.confirm(`全量同步会翻完官服全部历史公告页，首次建库可能需要几分钟。确认开始吗？`)&&Me(`full`)}),e.querySelector(`#sync-abort`)?.addEventListener(`click`,Ne),e.querySelector(`#sync-close`)?.addEventListener(`click`,()=>{N.syncPanelOpen=!1,Y()});let s=e.querySelector(`#sync-logs-box`);s&&(s.scrollTop=s.scrollHeight)}function Re(){let e=document.getElementById(`controls`);if(!e)return;let t=N.activeTab===`all`?N.items:N.items.filter(e=>e.tabs.includes(N.activeTab)),n=new Map;for(let e of t)n.set(e.announceType,(n.get(e.announceType)??0)+1);let r=Array.from(n.entries()).sort((e,t)=>t[1]-e[1]),i=V(),a=[`<button type="button" class="type-chip ${N.activeType===`all`?`active`:``}" data-type="all">全部分类 (${t.length})</button>`,...r.map(([e,t])=>{let n=s(e);return`<button type="button" class="type-chip ${N.activeType===e?`active`:``}" data-type="${R(e)}" style="background:${n.bg};color:${n.color};border-color:${n.border};">${R(n.label)} (${t})</button>`})].join(``);e.innerHTML=`
    <div class="search-row">
      <div class="search-wrap">
        <input
          type="search"
          id="search-input"
          class="search-input"
          placeholder="搜索日文标题、正文全文、日期（如 2026/12）、公告 ID 或卡池名…"
          value="${R(N.query)}"
        />
        <button type="button" id="search-clear" class="search-clear ${N.query?`visible`:``}" aria-label="清除搜索">×</button>
      </div>
      <button type="button" class="btn" id="btn-sort">
        ${N.sortOrder===`desc`?`↓ 最新在前`:`↑ 最早在前`}
      </button>
    </div>
    <div class="chip-row">${a}</div>
    <div class="meta-bar">
      <span>当前显示：<strong>${i.length}</strong> / 共 ${N.items.length} 条${N.searchIndexLoaded?`（已加载全文检索索引）`:N.searchIndexLoading?`（正在加载全文检索索引…）`:``}</span>
      <span>最近归档更新：${R(we(N.catalogUpdatedAt))}</span>
    </div>
  `;let o=e.querySelector(`#search-input`),c=e.querySelector(`#search-clear`);o?.addEventListener(`input`,()=>{let t=o.value;c?.classList.toggle(`visible`,!!t),!N.searchIndexLoaded&&!N.searchIndexLoading&&U(!1),I&&window.clearTimeout(I),I=window.setTimeout(()=>{N.query=t,N.visibleLimit=M,Le(),X();let n=e.querySelector(`.meta-bar strong`);n&&(n.textContent=String(V().length))},120)}),c?.addEventListener(`click`,()=>{N.query=``,N.visibleLimit=M,$()}),e.querySelector(`#btn-sort`)?.addEventListener(`click`,()=>{N.sortOrder=N.sortOrder===`desc`?`asc`:`desc`,N.visibleLimit=M,$()}),e.querySelectorAll(`[data-type]`).forEach(e=>{e.addEventListener(`click`,()=>{N.activeType=e.dataset.type||`all`,N.visibleLimit=M,$()})})}function X(){let e=document.getElementById(`timeline-root`);if(!e)return;if(N.loadingCatalog&&N.items.length===0){e.innerHTML=`<div class="empty-state"><h3>正在从 R2 加载公告目录…</h3><p>${R(N.gatewayUrl)}</p></div>`;return}if(N.catalogError&&N.items.length===0){e.innerHTML=`
      <div class="empty-state">
        <h3>公告目录加载失败</h3>
        <p>${R(N.catalogError)}</p>
        <button type="button" class="btn btn-primary" id="retry-cat">重试</button>
      </div>
    `,e.querySelector(`#retry-cat`)?.addEventListener(`click`,()=>void H(!0));return}let t=V();if(t.length===0){let t=N.items.length===0;e.innerHTML=`
      <div class="empty-state">
        <h3>${t?`R2 中还没有已归档的公告`:`没有找到匹配的公告`}</h3>
        <p>${t?`点击右上角「同步官服公告」执行首次全量拉取后，所有官方公告将按时间轴排列在这里。`:`请尝试修改搜索关键词或调整分类筛选条件。`}</p>
        ${t?`<button type="button" class="btn btn-primary" id="empty-open-sync">从官服首次同步</button>`:`<button type="button" class="btn" id="empty-reset">重置筛选</button>`}
      </div>
    `,e.querySelector(`#empty-open-sync`)?.addEventListener(`click`,()=>{N.syncPanelOpen=!0,K(),Y()}),e.querySelector(`#empty-reset`)?.addEventListener(`click`,()=>{N.activeTab=`all`,N.activeType=`all`,N.query=``,N.visibleLimit=M,$()});return}let n=Ee(N.query),r=t.slice(0,N.visibleLimit),i=[];for(let e of r){let t=B(e.openAt),n=i[i.length-1];n&&n.key===t.key?n.items.push(e):i.push({key:t.key,label:t.label,items:[e]})}let a=i.map(e=>{let t=e.items.map(e=>{let t=s(e.announceType),r=e.listBannerPath||e.contentBannerPath||e.pickupBannerPath,i=r?`${N.gatewayUrl}/assets/${r.split(`/`).map(encodeURIComponent).join(`/`)}?v=${e.updatedAt||0}`:``,a=Oe(e,n),o=e.tabs.filter(e=>e!==`update`).map(e=>`<span class="tab-mini">${e===`topics`?`热门主题`:e===`problem`?`维护·问题`:`内容信息`}</span>`).join(``),l=N.gashaRecordMap.get(e.id),u=l?c(l.series):null,d=l?`<span class="tab-mini">${l.decade===`early`?`上旬`:l.decade===`mid`?`中旬`:`下旬`}</span>`:``,f=l&&u?`<button type="button" class="series-inline-tag" data-jump-series="${l.series}" style="background:${u.bg};color:${u.textColor};border-color:${u.border}" title="点击进入「${R(u.label)}」单系列档案">${R(u.shortLabel)}</button>`:``,p=l&&l.idols.length>0?`<span class="tab-mini idol-mini">${R(l.idols.slice(0,3).map(w).join(`・`))}${l.idols.length>3?` +${l.idols.length-3}`:``}</span>`:``,m=l&&l.durationDays?`<span class="tab-mini">持续 ${l.durationDays} 天</span>`:``;return`
            <article class="notice-card ${i?``:`no-banner`}" data-notice-id="${R(e.id)}" tabindex="0" role="button">
              <div>
                <div class="card-meta">
                  <span class="type-badge" style="background:${t.bg};color:${t.color};border-color:${t.border};">${R(t.label)}</span>
                  ${f}
                  <span class="date-str">${R(z(e.openAt))} JST</span>
                  ${d}
                  ${m}
                  ${p}
                  ${o}
                  <span class="id-tag">#${R(e.id)}</span>
                </div>
                <h3 class="card-title">${De(e.title,n)}</h3>
                ${a?`<p class="card-snippet">${De(a,n)}</p>`:``}
              </div>
              ${i?`<img class="card-banner" src="${R(i)}" alt="" loading="lazy" />`:``}
            </article>
          `}).join(``);return`
        <section class="month-group" id="month-${R(e.key)}">
          <h2 class="month-heading">${R(e.label)}（${e.items.length} 条）</h2>
          ${t}
        </section>
      `}).join(``),o=t.length-r.length;e.innerHTML=a+(o>0?`<div class="load-more-wrap"><button type="button" class="btn" id="btn-load-more">加载更多（剩余 ${o} 条）</button></div>`:``),e.querySelectorAll(`[data-jump-series]`).forEach(e=>{e.addEventListener(`click`,t=>{t.stopPropagation();let n=e.dataset.jumpSeries;n&&(N.activeSeries=n,P(`series`))})}),e.querySelectorAll(`[data-notice-id]`).forEach(e=>{let t=e.dataset.noticeId;t&&(e.addEventListener(`click`,()=>void W(t)),e.addEventListener(`keydown`,e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),W(t))}))}),e.querySelector(`#btn-load-more`)?.addEventListener(`click`,()=>{N.visibleLimit+=M,X()})}function Z(){let e=document.getElementById(`modal-slot`);if(!e)return;if(!N.selectedId){e.innerHTML=``,document.body.style.overflow=``;return}let t=V(),n=t.findIndex(e=>e.id===N.selectedId),r=(n>=0?t[n]:N.items.find(e=>e.id===N.selectedId))??null;if(!r){e.innerHTML=``;return}document.body.style.overflow=`hidden`;let i=s(r.announceType),a=n>0?t[n-1]:null,o=n>=0&&n<t.length-1?t[n+1]:null,c=r.pickupBannerPath||r.contentBannerPath||r.listBannerPath,l=c?`${N.gatewayUrl}/assets/${c.split(`/`).map(encodeURIComponent).join(`/`)}?v=${r.updatedAt||0}`:``,u=N.articleHtmlCache.get(r.id),d=``;d=N.articleLoading?`<div class="empty-state"><h3>正在加载日文原文…</h3></div>`:N.articleError?`<div class="empty-state"><h3>正文加载失败</h3><p>${R(N.articleError)}</p></div>`:`
      ${l?`<img class="modal-banner-preview" src="${R(l)}" alt="" />`:``}
      <div class="notice-html-root">${u??``}</div>
    `,e.innerHTML=`
    <div class="modal-backdrop" id="modal-backdrop">
      <div class="modal-card" role="dialog" aria-modal="true">
        <div class="modal-head">
          <div style="min-width:0;">
            <div class="card-meta" style="margin-bottom:4px;">
              <span class="type-badge" style="background:${i.bg};color:${i.color};border-color:${i.border};">${R(i.label)}</span>
              <span class="date-str">发布：${R(z(r.openAt))} JST</span>
              ${r.updatedAt&&r.updatedAt!==r.openAt?`<span class="date-str">更新：${R(z(r.updatedAt))} JST</span>`:``}
              <span class="id-tag">#${R(r.id)}</span>
            </div>
            <h2 class="modal-title">${R(r.title)}</h2>
          </div>
          <button type="button" class="btn btn-sm" id="modal-close">关闭</button>
        </div>
        <div class="modal-body">${d}</div>
        <div class="modal-foot">
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="modal-prev" ${a?``:`disabled`}>← 上一条</button>
            <button type="button" class="btn btn-sm" id="modal-next" ${o?``:`disabled`}>下一条 →</button>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="modal-copy-link">复制直链</button>
          </div>
        </div>
      </div>
    </div>
  `,e.querySelector(`#modal-close`)?.addEventListener(`click`,Ae),e.querySelector(`#modal-backdrop`)?.addEventListener(`click`,e=>{e.target===e.currentTarget&&Ae()}),e.querySelector(`#modal-prev`)?.addEventListener(`click`,()=>{a&&W(a.id)}),e.querySelector(`#modal-next`)?.addEventListener(`click`,()=>{o&&W(o.id)}),e.querySelector(`#modal-copy-link`)?.addEventListener(`click`,()=>{let e=`${location.origin}${location.pathname}${location.search}#notice=${r.id}`;navigator.clipboard?.writeText(e),L(`已复制该公告的直达链接`)})}function ze(){let e=document.getElementById(`toast-slot`);e&&(e.innerHTML=N.toastText?`<div class="toast">${R(N.toastText)}</div>`:``)}function Q(){let e=document.getElementById(`wide-view-wrap`),t=document.getElementById(`wide-view-root`),n=document.getElementById(`timeline-shell`);e&&t&&n&&(N.activeView===`timeline`?(e.style.display=`none`,n.style.display=`grid`):(n.style.display=`none`,e.style.display=`block`,N.loadingCatalog&&N.items.length===0?t.innerHTML=`<div class="empty-state"><h3>正在从 R2 加载公告目录…</h3><p>${R(N.gatewayUrl)}</p></div>`:N.activeView===`calendar`?me(t,{gatewayUrl:N.gatewayUrl,allGashaRecords:N.gashaRecords,scope:N.gashaScope,layout:N.calLayout,yearFilter:N.calYear,selectedSeries:N.calSelectedSeries,idolFilter:N.calIdol,unitFilter:N.calUnit,sortOrder:N.calSortOrder,onScopeChange:e=>{N.gashaScope=e,Q()},onLayoutChange:e=>{N.calLayout=e,Q()},onYearChange:e=>{N.calYear=e,Q()},onToggleSeries:e=>{N.calSelectedSeries.has(e)?N.calSelectedSeries.delete(e):N.calSelectedSeries.add(e),Q()},onSoloSeries:e=>{N.calSelectedSeries.clear(),e&&N.calSelectedSeries.add(e),Q()},onIdolChange:e=>{N.calIdol=e,Q()},onUnitChange:e=>{N.calUnit=e,Q()},onSortToggle:()=>{N.calSortOrder=N.calSortOrder===`desc`?`asc`:`desc`,Q()},onOpenNotice:e=>void W(e),onJumpToSeries:e=>{N.activeSeries=e,P(`series`)}}):N.activeView===`series`?_e(t,{gatewayUrl:N.gatewayUrl,allGashaRecords:N.gashaRecords,activeSeries:N.activeSeries,sortOrder:N.seriesSortOrder,onSelectSeries:e=>{N.activeSeries=e,history.replaceState(null,``,`#view=series&s=${e}`),Q()},onSortToggle:()=>{N.seriesSortOrder=N.seriesSortOrder===`desc`?`asc`:`desc`,Q()},onOpenNotice:e=>void W(e),onFilterCalendar:e=>{N.calSelectedSeries.clear(),N.calSelectedSeries.add(e),N.gashaScope=`all`,P(`calendar`)}}):ye(t,{allItems:N.items,allGashaRecords:N.gashaRecords,scope:N.gashaScope,matrixSort:N.matrixSort,onScopeChange:e=>{N.gashaScope=e,Q()},onMatrixSortChange:e=>{N.matrixSort=e,Q()},onJumpToSeries:e=>{N.activeSeries=e,P(`series`)},onJumpToIdolCalendar:e=>{N.calIdol=e,N.calUnit=`all`,N.calYear=`all`,N.calSelectedSeries.clear(),N.gashaScope=`core`,P(`calendar`)}})))}function $(){Pe(),J(),Q(),N.activeView===`timeline`&&(Le(),Re(),X()),Y(),Z(),ze()}Ce(),Pe(),$(),K(),H(!1).then(()=>{U(!1)});