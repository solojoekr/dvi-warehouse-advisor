// ==UserScript==
// @name         DVI 仓库处置顾问
// @namespace    https://dviconomy.pages.dev/
// @version      2.13.1
// @description  在 Deep Vein Idle 仓库「自动整理」按钮左侧新增「仓库顾问」开关：点开后仓库窗口左侧外侧贴出等高面板（不遮挡仓库内容），鼠标悬停道具时面板分层显示该物品的全部处置行为（市场/商人 / 炼金 / 家园 / 派生制作 / 精通），每种行为都给出每件净收益（含负收益）并统一排序；面板随仓库开关自动显隐；炼金界面额外标注每个可溶解物品的溶解盈亏。
// @author       solojoekr
// @license      MIT
// @homepageURL  https://github.com/solojoekr/dvi-warehouse-advisor
// @supportURL   https://github.com/solojoekr/dvi-warehouse-advisor/issues
// @updateURL    https://update.greasyfork.org/scripts/611578/DVI%20%E4%BB%93%E5%BA%93%E5%A4%84%E7%BD%AE%E9%A1%BE%E9%97%AE.meta.js
// @downloadURL  https://update.greasyfork.org/scripts/611578/DVI%20%E4%BB%93%E5%BA%93%E5%A4%84%E7%BD%AE%E9%A1%BE%E9%97%AE.user.js
// @match        https://deepveinidle.com/*
// @match        https://www.deepveinidle.com/*
// @match        https://cn.deepveinidle.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_xmlhttpRequest
// @grant        unsafeWindow
// @connect      deepveinidle.com
// @connect      dviconomy.pages.dev
// ==/UserScript==

/* 数据来源
 * - 配方 / 炼金产率 / 家园点数：dviconomy.pages.dev 内嵌数据（与 DVI 1.0.1237 同步）
 * - 精通档位与点数：游戏客户端规则（档位 1/10/100/1k/1e4/1e5/1e6/1e7，点数 1/1/3/10/35/120/420/1500，品质倍率 1/3/10/30/100）
 * - 行情：deepveinidle.com/api/market/prices.json（实时，每 60 秒刷新；不使用任何内嵌旧价格）
 *
 * 计价口径（2.x 分层版）
 *   每个行为都折算成「每件库存物品最终净换回多少金币」：
 *     市场层 = 即卖 / 挂单（扣 3% 税）或 卖商人（免税，价值 × 40%）
 *     炼金层 = 溶解出的精华 × 精华单价
 *     家园层 = 点数 × 该类别每点最低金币成本
 *     派生层 = 沿配方链做到底的产物变现 − 其他原料机会成本（按终端价值计）
 *     精通层 = 精通点 × 点估值 + 产物变现 − 补款 − 库存原料机会成本
 *   基准 = 市场最优变现价；其余各层显示相对基准的差额（负数照实显示）。
 */
(function () {
  'use strict';

  // ================= 内置数据（由 dviconomy 数据层导出） =================
  const DATA = {"names":{"1":["Copper","铜矿"],"2":["Tin","锡矿"],"3":["Iron","铁矿"],"4":["Silver","银矿"],"5":["Coal","煤炭"],"6":["Gold","金矿"],"7":["Cobalt","钴矿"],"8":["Meteoric","陨铁矿"],"9":["Dune stalker","Dune stalker"],"10":["Logs","原木"],"11":["Oak logs","橡木"],"12":["Willow logs","柳木"],"13":["Maple logs","枫木"],"14":["Yew logs","紫杉木"],"15":["Magic logs","魔法原木"],"16":["Grave beetle","Grave beetle"],"17":["Sump crawler","Sump crawler"],"18":["Stone eater","Stone eater"],"19":["Barrow hound","Barrow hound"],"20":["Shrimp","虾"],"21":["Sardine","沙丁鱼"],"22":["Trout","鳟鱼"],"23":["Salmon","三文鱼"],"24":["Tuna","金枪鱼"],"25":["Lobster","龙虾"],"26":["Swordfish","剑鱼"],"27":["Shark","鲨鱼"],"28":["Shark","鲨鱼"],"30":["Tree","Tree"],"31":["Oak","Oak"],"32":["Willow","Willow"],"33":["Maple","Maple"],"34":["Yew","Yew"],"35":["Magic","Magic"],"40":["Bronze bar","青铜锭"],"41":["Iron bar","铁锭"],"42":["Steel bar","钢锭"],"43":["Cobalt bar","钴锭"],"44":["Meteoric bar","陨铁锭"],"45":["Meteoric bar","陨铁锭"],"46":["Bronze axe","青铜斧"],"47":["Iron axe","铁斧"],"48":["Steel axe","钢斧"],"49":["Cobalt axe","钴斧"],"50":["Meteoric axe","陨铁斧"],"51":["Bronze pickaxe","青铜镐"],"52":["Iron pickaxe","铁镐"],"53":["Steel pickaxe","钢镐"],"54":["Cobalt pickaxe","钴镐"],"55":["Meteoric pickaxe","陨铁镐"],"56":["Bronze rod","青铜钓竿"],"57":["Iron rod","铁钓竿"],"58":["Steel rod","钢钓竿"],"59":["Cobalt rod","钴钓竿"],"60":["Cooked shrimp","熟虾"],"61":["Cooked sardine","熟沙丁鱼"],"62":["Cooked trout","熟鳟鱼"],"63":["Cooked salmon","熟三文鱼"],"64":["Cooked tuna","熟金枪鱼"],"65":["Cooked lobster","熟龙虾"],"66":["Cooked swordfish","熟剑鱼"],"67":["Cooked shark","熟鲨鱼"],"68":["Cook shark","Cook shark"],"69":["Potato stew","土豆炖鱼"],"70":["Burnt food","烧焦的食物"],"71":["Turnip stew","芜菁炖鱼"],"72":["Bitterroot stew","苦根炖鱼"],"73":["Voidmelon stew","虚空瓜炖鱼"],"74":["Ember stew","余烬炖鱼"],"75":["Fire stew","烈焰炖鱼"],"76":["Salted shrimp","腌虾"],"77":["Salted sardine","腌沙丁鱼"],"78":["Salted trout","腌鳟鱼"],"79":["Salted salmon","腌三文鱼"],"80":["Bronze pickaxe","青铜镐"],"81":["Iron pickaxe","铁镐"],"82":["Steel pickaxe","钢镐"],"83":["Cobalt pickaxe","钴镐"],"84":["Meteoric pickaxe","陨铁镐"],"85":["Bronze rod","青铜钓竿"],"86":["Iron rod","铁钓竿"],"87":["Steel rod","钢钓竿"],"88":["Cobalt rod","钴钓竿"],"89":["Meteoric rod","陨铁钓竿"],"90":["Bronze axe","青铜斧"],"91":["Iron axe","铁斧"],"92":["Steel axe","钢斧"],"93":["Cobalt axe","钴斧"],"94":["Meteoric axe","陨铁斧"],"100":["Rough gem","粗糙宝石"],"104":["Vein Colossus","Vein Colossus"],"110":["Bronze blade","青铜剑"],"111":["Iron blade","铁剑"],"112":["Steel blade","钢剑"],"113":["Cobalt blade","钴剑"],"114":["Meteoric blade","陨铁剑"],"115":["Bronze shield","青铜盾"],"116":["Iron shield","铁盾"],"117":["Steel shield","钢盾"],"118":["Cobalt shield","钴盾"],"119":["Meteoric shield","陨铁盾"],"120":["Bronze helm","青铜头盔"],"121":["Iron helm","铁头盔"],"122":["Steel helm","钢头盔"],"123":["Cobalt helm","钴头盔"],"124":["Meteoric helm","陨铁头盔"],"125":["Bronze plate","青铜铠甲"],"126":["Iron plate","铁铠甲"],"127":["Steel plate","钢铠甲"],"128":["Cobalt plate","钴铠甲"],"129":["Meteoric plate","陨铁铠甲"],"130":["Bronze greaves","青铜护腿"],"131":["Iron greaves","铁护腿"],"132":["Steel greaves","钢护腿"],"133":["Cobalt greaves","钴护腿"],"134":["Meteoric greaves","陨铁护腿"],"140":["Shortbow","短弓"],"141":["Oak shortbow","橡木短弓"],"142":["Willow shortbow","柳木短弓"],"143":["Maple shortbow","枫木短弓"],"144":["Yew shortbow","紫杉短弓"],"145":["Magic shortbow","魔法短弓"],"146":["Longbow","长弓"],"147":["Oak longbow","橡木长弓"],"148":["Willow longbow","柳木长弓"],"149":["Maple longbow","枫木长弓"],"150":["Yew longbow","紫杉长弓"],"151":["Magic longbow","魔法长弓"],"152":["Staff","法杖"],"153":["Oak staff","橡木法杖"],"154":["Willow staff","柳木法杖"],"155":["Maple staff","枫木法杖"],"156":["Yew staff","紫杉法杖"],"157":["Magic staff","魔法法杖"],"160":["Potato seed","土豆种子"],"161":["Glowcap spore","荧光菇孢子"],"162":["Turnip seed","芜菁种子"],"163":["Bitterroot seed","苦根种子"],"164":["Voidmelon seed","虚空瓜种子"],"165":["Pepper seed","辣椒种子"],"170":["Potato","土豆"],"171":["Glowcap","荧光菇"],"172":["Cave turnip","洞穴芜菁"],"173":["Bitterroot","苦根"],"174":["Voidmelon","虚空瓜"],"175":["Ember pepper","余烬辣椒"],"180":["Cut gem","切割宝石"],"181":["Silver ring","白银戒指"],"182":["Gold ring","黄金戒指"],"183":["Meteoric ring","陨铁戒指"],"184":["Silver amulet","白银护符"],"185":["Gold amulet","黄金护符"],"186":["Meteoric amulet","陨铁护符"],"190":["Sage seed","鼠尾草种子"],"191":["Nightshade seed","颠茄种子"],"192":["Dragonleaf seed","龙叶种子"],"193":["Sage","鼠尾草"],"194":["Nightshade","颠茄"],"195":["Dragonleaf","龙叶"],"200":["Staff","法杖"],"201":["Gnawed charm","啃噬护符"],"202":["Bog pearl","沼泽珍珠"],"203":["Dry sigil","干枯符印"],"204":["Cairn token","石冢徽记"],"205":["Rime fang","寒霜之牙"],"206":["Ember heart","余烬之心"],"207":["Abyssal eye","深渊之眼"],"208":["Voidshard","虚空碎片"],"209":["Gravemaw skull","墓噬者头骨"],"210":["Sage","鼠尾草"],"211":["Riftborne heart","裂生之心"],"212":["Colossus core","巨像核心"],"213":["Wraith ash","怨灵之烬"],"214":["Stalker fang","潜袭者之牙"],"215":["Troll tusk","巨魔獠牙"],"216":["Wight crown","尸灵王冠"],"217":["Drake scale","幼龙鳞"],"218":["Colossus ember","巨像余烬"],"220":["Gatherer's draught","采集者药剂"],"221":["Hunter's brew","猎人酿剂"],"222":["Warrior's tonic","战士补剂"],"223":["Elixir of the vein","矿脉灵药"],"224":["Abyssal tonic","深渊补剂"],"225":["Swift draught","疾行药剂"],"226":["Nourishing draught","滋养药剂"],"227":["Haste draught","急速药剂"],"230":["Cut gem","切割宝石"],"231":["Silver ring","白银戒指"],"232":["Gold ring","黄金戒指"],"233":["Meteoric ring","陨铁戒指"],"234":["Silver amulet","白银护符"],"235":["Gold amulet","黄金护符"],"236":["Meteoric amulet","陨铁护符"],"240":["Gnawer pelt","啃噬者毛皮"],"241":["Bogling skin","沼灵皮"],"242":["Husk chitin","空壳甲壳"],"243":["Cairn bone","石冢骨"],"244":["Wraith dust","怨灵之尘"],"245":["Rimewolf fur","霜狼毛皮"],"246":["Stalker claw","潜袭者之爪"],"247":["Ember scale","余烬之鳞"],"248":["Troll hide","巨魔皮"],"249":["Horror ichor","恐魔脓液"],"250":["Ice wight shard","冰尸碎片"],"251":["Drake hide","幼龙皮"],"252":["Colossus chip","巨像碎片"],"253":["Silk robe","丝绸长袍"],"254":["Gilded hood","镀金兜帽"],"255":["Gilded skirt","镀金裙"],"256":["Gilded robe","镀金长袍"],"257":["Voidweave hood","虚织兜帽"],"258":["Voidweave skirt","虚织裙"],"259":["Voidweave robe","虚织长袍"],"260":["Pelt coif","兽皮头巾"],"261":["Pelt jerkin","兽皮上衣"],"262":["Pelt chaps","兽皮护腿"],"263":["Bogskin coif","沼皮头巾"],"264":["Bogskin jerkin","沼皮上衣"],"265":["Bogskin chaps","沼皮护腿"],"266":["Chitin coif","甲壳头巾"],"267":["Chitin jerkin","甲壳上衣"],"268":["Chitin chaps","甲壳护腿"],"269":["Fur coif","毛皮头巾"],"270":["Fur jerkin","毛皮上衣"],"271":["Fur chaps","毛皮护腿"],"272":["Scale coif","鳞片头巾"],"273":["Scale jerkin","鳞片上衣"],"274":["Scale chaps","鳞片护腿"],"275":["Pelt gloves","兽皮手套"],"276":["Bogskin gloves","沼皮手套"],"277":["Chitin gloves","甲壳手套"],"278":["Bone gloves","骨手套"],"279":["Scale gloves","鳞片手套"],"280":["Pelt quiver","兽皮箭袋"],"281":["Bogskin quiver","沼皮箭袋"],"282":["Chitin quiver","甲壳箭袋"],"283":["Fur quiver","毛皮箭袋"],"284":["Scale quiver","鳞片箭袋"],"285":["Linen grimoire","亚麻魔典"],"286":["Silk grimoire","丝绸魔典"],"287":["Gilded grimoire","镀金魔典"],"288":["Voidweave grimoire","虚织魔典"],"289":["Troll coif","巨魔头巾"],"290":["Troll chaps","巨魔护腿"],"291":["Troll jerkin","巨魔上衣"],"292":["Drake coif","幼龙头巾"],"293":["Gem pack","宝石包"],"294":["Drake jerkin","幼龙上衣"],"295":["Wightweave hood","尸织兜帽"],"296":["Wightweave skirt","尸织裙"],"297":["Wightweave robe","尸织长袍"],"298":["Troll quiver","巨魔箭袋"],"299":["Drake quiver","幼龙箭袋"],"300":["Homespun bolt","粗布匹"],"301":["Silk bolt","丝绸布匹"],"302":["Gilded bolt","镀金布匹"],"303":["Voidweave bolt","虚织布匹"],"304":["Homespun hood","粗布兜帽"],"305":["Homespun robe","粗布长袍"],"306":["Homespun skirt","粗布裙"],"307":["Silk hood","丝绸兜帽"],"308":["Silk robe","丝绸长袍"],"309":["Silk skirt","丝绸裙"],"310":["Gilded hood","镀金兜帽"],"311":["Gilded robe","镀金长袍"],"312":["Gilded skirt","镀金裙"],"313":["Voidweave hood","虚织兜帽"],"314":["Voidweave robe","虚织长袍"],"315":["Voidweave skirt","虚织裙"],"316":["Cobalt hammer","钴锤"],"317":["Meteoric hammer","陨铁锤"],"318":["Bronze knife","青铜刀"],"319":["Iron knife","铁刀"],"320":["Steel knife","钢刀"],"321":["Cobalt knife","钴刀"],"322":["Meteoric knife","陨铁刀"],"323":["Pelt gloves","兽皮手套"],"324":["Bogskin gloves","沼皮手套"],"325":["Chitin gloves","甲壳手套"],"326":["Bone gloves","骨手套"],"327":["Scale gloves","鳞片手套"],"328":["Horse","马"],"329":["Pelt quiver","兽皮箭袋"],"330":["Bogskin quiver","沼皮箭袋"],"331":["Chitin quiver","甲壳箭袋"],"332":["Fur quiver","毛皮箭袋"],"333":["Scale quiver","鳞片箭袋"],"334":["Linen grimoire","亚麻魔典"],"335":["Silk grimoire","丝绸魔典"],"336":["Gilded grimoire","镀金魔典"],"337":["Voidweave grimoire","虚织魔典"],"338":["Troll coif","巨魔头巾"],"339":["Troll jerkin","巨魔上衣"],"340":["Troll chaps","巨魔护腿"],"341":["Drake coif","幼龙头巾"],"342":["Drake jerkin","幼龙上衣"],"343":["Drake chaps","幼龙护腿"],"344":["Wightweave hood","尸织兜帽"],"345":["Wightweave robe","尸织长袍"],"346":["Wightweave skirt","尸织裙"],"347":["Troll quiver","巨魔箭袋"],"348":["Drake quiver","幼龙箭袋"],"349":["Wightweave grimoire","尸织魔典"],"350":["Colossus blade","巨像之剑"],"351":["Colossus shield","巨像之盾"],"352":["Colossus helm","巨像头盔"],"353":["Colossus plate","巨像铠甲"],"354":["Colossus greaves","巨像护腿"],"355":["Leviathan scale","利维坦之鳞"],"356":["Wyrm ember","巨龙余烬"],"357":["Leviathan amulet","利维坦护符"],"358":["Wyrm ring","巨龙戒指"],"359":["Protection scroll","保护卷轴"],"360":["Bronze pan","青铜平底锅"],"361":["Iron pan","铁平底锅"],"362":["Steel pan","钢平底锅"],"363":["Cobalt pan","钴平底锅"],"364":["Meteoric pan","陨铁平底锅"],"365":["Bronze hammer","青铜锤"],"366":["Iron hammer","铁锤"],"367":["Steel hammer","钢锤"],"368":["Cobalt hammer","钴锤"],"369":["Meteoric hammer","陨铁锤"],"370":["Bronze knife","青铜刀"],"371":["Iron knife","铁刀"],"372":["Steel knife","钢刀"],"373":["Cobalt knife","钴刀"],"374":["Meteoric knife","陨铁刀"],"375":["Bronze needle","青铜针"],"376":["Iron needle","铁针"],"377":["Steel needle","钢针"],"378":["Cobalt needle","钴针"],"379":["Meteoric needle","陨铁针"],"380":["Bronze mortar","青铜研钵"],"381":["Iron mortar","铁研钵"],"382":["Steel mortar","钢研钵"],"383":["Cobalt mortar","钴研钵"],"384":["Meteoric mortar","陨铁研钵"],"385":["Bronze hoe","青铜锄"],"386":["Iron hoe","铁锄"],"387":["Steel hoe","钢锄"],"388":["Cobalt hoe","钴锄"],"389":["Meteoric hoe","陨铁锄"],"390":["Bronze greatsword","青铜大剑"],"391":["Iron greatsword","铁大剑"],"392":["Steel greatsword","钢大剑"],"393":["Cobalt greatsword","钴大剑"],"394":["Meteoric greatsword","陨铁大剑"],"395":["Colossus greatsword","巨像大剑"],"396":["Golden Week gift box","金秋礼盒"],"397":["Moon box","满月礼盒"],"398":["Cinder Imp","烬火小魔"],"399":["Moon Jelly","月水母"],"400":["Pebble golem","小石魔像"],"401":["Baby kraken","小海妖"],"402":["Acorn squirrel","橡果松鼠"],"403":["Queen bee","蜂后"],"404":["Raccoon","浣熊"],"405":["Chef rat","厨师鼠"],"406":["Ember salamander","余烬蝾螈"],"407":["Fletch falcon","箭羽隼"],"408":["Toadstool","毒蘑菇人"],"409":["Yarn kitten","毛线小猫"],"410":["Star fairy","星辰小仙"],"427":["Essence Slime","精华史莱姆"],"572":["Tideforged rod","潮锻鱼竿"],"573":["Tideforged pan","潮锻煎锅"],"574":["Puffcap","蓬帽菇"],"575":["Sporeforged axe","孢锻斧"],"576":["Sporeforged knife","孢锻刀"],"600":["Bronze flask","青铜烧瓶"],"601":["Iron flask","铁烧瓶"],"602":["Steel flask","钢烧瓶"],"603":["Cobalt flask","钴烧瓶"],"604":["Meteoric flask","陨铁烧瓶"],"629":["Drakestring shortbow","龙弦短弓"],"630":["Drakestring longbow","龙弦长弓"],"631":["Emberwood staff","余烬木法杖"],"632":["Abyssweave hood","渊织兜帽"],"633":["Abyssweave robe","渊织长袍"],"634":["Abyssweave skirt","渊织裙"],"635":["Abyssweave grimoire","渊织魔典"],"664":["Heartforger gloves","心火锻师手套"],"684":["Embers","心火晶核"],"685":["Wreck coins","沉船金币"],"686":["Spores","孢子"],"687":["Cooling draught","冷却药剂"],"688":["Abyssal Pearl","深渊珍珠"],"689":["Living Heartwood","活心木"],"690":["Forge coke","锻炉焦炭"],"691":["Kraken's Arm","海妖之臂"],"692":["Colony in a Jar","瓶中菌群"],"693":["Forge bread","锻炉面包"],"694":["Chum","鱼饵碎"],"695":["Lampwood","灯木"],"696":["Heart in Glass","玻璃之心"],"697":["Heart Core","心火之核"],"698":["Heartforged pickaxe","心火锻造镐"],"699":["Heartforged hammer","心火锻造锤"],"700":["Firework powder","烟花火药"],"701":["Cobalt rocket","钴火箭"],"702":["Void rain","虚空雨"],"703":["Golden arrow rain","金箭雨"],"704":["Jewel crown","宝石王冠"],"705":["Dragon egg","龙蛋"],"706":["Blooms","花瓣币"],"707":["Living Seed","活种"],"708":["Blight in a Pot","盆中枯萎之花"],"709":["Smudge herbs","熏药草"],"710":["Sproutling","小芽苗"],"711":["Bloomforged hoe","花锻锄头"],"712":["Bloomforged mortar","花锻研钵"],"713":["Honours","荣誉"],"714":["Keystone","拱心石"],"715":["Model Keep","要塞模型"],"716":["Beacon pitch","烽火沥青"],"717":["Little Ram","小撞羊"],"718":["Wardenforged gloves","守望锻手套"],"719":["Wardenforged needle","守望锻针"],"720":["Heartforger's Lantern","锻心者矿灯"],"721":["Cinderheart Tongs","烬心火钳"],"722":["Kraken's Tideglass Float","海妖潮玻璃浮标"],"723":["Brinehorn Flask","咸角瓶"],"724":["Sporecap Felling Wedge","孢帽伐木楔"],"725":["Colony Quill-jig","菌群羽箭架"],"726":["Blightroot Seed Satchel","枯根种子袋"],"727":["Blight-glass Alembic","枯萎玻璃蒸馏器"],"728":["Cutpurse's Satchel","扒手钱袋"],"729":["Armourer's Awl","铠甲匠锥"],"730":["Raidstone Whetstone","突袭石磨刀石"],"731":["Heart Core shard","心火之核碎片"],"732":["Pearl fragment","珍珠碎片"],"733":["Heartwood splinter","活心木碎片"],"734":["Seed husk","活种碎壳"],"735":["Keystone chip","拱心石碎块"],"736":["Heartcinder","心烬石"],"737":["Kraken ink","海妖墨"],"738":["Amberheart","琥珀之心"],"739":["Blightseed","枯萎种子"],"740":["Siege banner","攻城旗帜"],"760":["Singles' Day box","双十一礼盒"],"761":["Jade Pixiu","玉貅"],"762":["Community gift box","社区礼盒"],"764":["Enhance essence","强化精华"],"770":["Bronze flask","青铜烧瓶"],"771":["Iron flask","铁烧瓶"],"772":["Steel flask","钢烧瓶"],"773":["Cobalt flask","钴烧瓶"],"774":["Meteoric flask","陨铁烧瓶"],"775":["Clean essence","纯净精华"],"776":["Philosopher's piece","贤者之石碎片"],"777":["Philosopher's Stone","贤者之石"],"778":["Boss essence","首领精华"],"779":["House essence","家园精华"],"850":["Ossuary relic","藏骨堂遗物"],"851":["Warden's heart","守望者之心"],"852":["Little Warden","小守望者"],"895":["Tomb relic","古墓遗物"],"896":["Sovereign's heart","君王之心"],"897":["Little Sovereign","小君王"],"898":["Frosthold relic","霜堡遗物"],"899":["Grimfrost's heart","冷霜之心"],"900":["Little Grimfrost","小冷霜"],"901":["Dungeon 1 chest","地下城 1 宝箱"],"902":["Dungeon 2 chest","地下城 2 宝箱"],"903":["Dungeon 3 chest","地下城 3 宝箱"],"906":["Half Warden's heart","半颗守望者之心"],"907":["Half Sovereign's heart","半颗君王之心"],"908":["Half Grimfrost's heart","半颗冷霜之心"],"909":["Dungeon key","地牢钥匙"],"910":["Tomb key","古墓钥匙"],"911":["Frosthold key","霜堡钥匙"],"912":["Bone ward","骨护药剂"],"913":["Tomb balm","古墓香膏"],"914":["Frost tonic","霜寒补剂"],"915":["Quarter Warden's heart","四分之一颗守望者之心"],"916":["Quarter Sovereign's heart","四分之一颗君王之心"],"917":["Quarter Grimfrost's heart","四分之一颗冷霜之心"],"922":["Unfinished Bonebound greatsword","Unfinished Bonebound greatsword"],"926":["Unfinished Bonebound shortbow","Unfinished Bonebound shortbow"],"962":["Steel whetstone","钢磨刀石"],"963":["Cobalt whetstone","钴磨刀石"],"964":["Meteoric whetstone","陨铁磨刀石"],"965":["Maple arrows","枫木箭"],"966":["Yew arrows","紫杉木箭"],"967":["Magic arrows","魔法箭"],"968":["Bone runes","骨符文"],"969":["Ichor runes","脓液符文"],"970":["Shard runes","碎片符文"],"971":["Sunder Dust","撕裂粉尘"],"972":["Blinding Dust","致盲粉尘"],"973":["Drowse Dust","昏睡粉尘"],"980":["Warden's earring","守望者耳环"],"981":["Sovereign's earring","君王耳环"],"982":["Rimehide earring","霜皮耳环"],"983":["Grimfrost's earring","冷霜耳环"],"984":["Quartermaster's earring","军需官耳环"],"985":["Thrifty earring","节俭耳环"],"986":["Keyfinder's earring","寻钥者耳环"],"987":["Steady hand earring","稳手耳环"],"988":["Bosskeeper's earring","饲首者耳环"],"989":["Packmaster's coat","驮夫大衣"],"990":["Bosskeeper's tonic","饲首者补剂"],"991":["Christmas gift","圣诞礼物"],"992":["Key fragment","钥匙碎片"],"993":["Steadfast earring","恒心耳环"],"994":["Scholar's earring","学者耳环"],"995":["Harvester's earring","丰收者耳环"],"996":["Culling Dust","斩杀粉尘"],"997":["Golden Christmas gift","金色圣诞礼物"]},"craft":{"40":{"skill":"smithing","level":1,"qty":1,"inputs":[[1,1],[2,1]]},"41":{"skill":"smithing","level":15,"qty":1,"inputs":[[3,1]]},"42":{"skill":"smithing","level":30,"qty":1,"inputs":[[3,1],[5,2]]},"43":{"skill":"smithing","level":60,"qty":1,"inputs":[[7,1],[5,3]]},"44":{"skill":"smithing","level":85,"qty":1,"inputs":[[8,1],[5,4]]},"60":{"skill":"cooking","level":1,"qty":1,"inputs":[[20,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":26}},"61":{"skill":"cooking","level":5,"qty":1,"inputs":[[21,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":30}},"62":{"skill":"cooking","level":20,"qty":1,"inputs":[[22,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":45}},"63":{"skill":"cooking","level":30,"qty":1,"inputs":[[23,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":55}},"64":{"skill":"cooking","level":45,"qty":1,"inputs":[[24,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":70}},"65":{"skill":"cooking","level":60,"qty":1,"inputs":[[25,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":85}},"66":{"skill":"cooking","level":75,"qty":1,"inputs":[[26,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":100}},"67":{"skill":"cooking","level":90,"qty":1,"inputs":[[27,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":115}},"80":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,2]]},"81":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,2]]},"82":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,2]]},"83":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,2]]},"84":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,2]]},"85":{"skill":"fletching","level":1,"qty":1,"inputs":[[40,1],[10,1]]},"86":{"skill":"fletching","level":15,"qty":1,"inputs":[[41,1],[11,1]]},"87":{"skill":"fletching","level":30,"qty":1,"inputs":[[42,1],[12,1]]},"88":{"skill":"fletching","level":60,"qty":1,"inputs":[[43,1],[14,1]]},"89":{"skill":"fletching","level":85,"qty":1,"inputs":[[44,1],[15,1]]},"90":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,2]]},"91":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,2]]},"92":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,2]]},"93":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,2]]},"94":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,2]]},"110":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,1]]},"111":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,1]]},"112":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,1]]},"113":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,1]]},"114":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,1]]},"115":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,3]]},"116":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,3]]},"117":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,3]]},"118":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,3]]},"119":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,3]]},"120":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,2]]},"121":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,2]]},"122":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,2]]},"123":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,2]]},"124":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,2]]},"125":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,5]]},"126":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,5]]},"127":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,5]]},"128":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,5]]},"129":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,5]]},"130":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,4]]},"131":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,4]]},"132":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,4]]},"133":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,4]]},"134":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,4]]},"140":{"skill":"fletching","level":1,"qty":1,"inputs":[[10,1]]},"141":{"skill":"fletching","level":15,"qty":1,"inputs":[[11,1]]},"142":{"skill":"fletching","level":30,"qty":1,"inputs":[[12,1]]},"143":{"skill":"fletching","level":45,"qty":1,"inputs":[[13,1]]},"144":{"skill":"fletching","level":60,"qty":1,"inputs":[[14,1]]},"145":{"skill":"fletching","level":75,"qty":1,"inputs":[[15,1]]},"146":{"skill":"fletching","level":1,"qty":1,"inputs":[[10,2]]},"147":{"skill":"fletching","level":15,"qty":1,"inputs":[[11,2]]},"148":{"skill":"fletching","level":30,"qty":1,"inputs":[[12,2]]},"149":{"skill":"fletching","level":45,"qty":1,"inputs":[[13,2]]},"150":{"skill":"fletching","level":60,"qty":1,"inputs":[[14,2]]},"151":{"skill":"fletching","level":75,"qty":1,"inputs":[[15,2]]},"152":{"skill":"fletching","level":1,"qty":1,"inputs":[[10,2]]},"153":{"skill":"fletching","level":15,"qty":1,"inputs":[[11,2]]},"154":{"skill":"fletching","level":30,"qty":1,"inputs":[[12,2]]},"155":{"skill":"fletching","level":45,"qty":1,"inputs":[[13,2]]},"156":{"skill":"fletching","level":60,"qty":1,"inputs":[[14,2]]},"157":{"skill":"fletching","level":75,"qty":1,"inputs":[[15,2]]},"180":{"skill":"crafting","level":1,"qty":1,"inputs":[[100,1]]},"181":{"skill":"crafting","level":20,"qty":1,"inputs":[[4,1],[180,1]]},"182":{"skill":"crafting","level":45,"qty":1,"inputs":[[6,1],[180,1]]},"183":{"skill":"crafting","level":75,"qty":1,"inputs":[[44,1],[180,2]]},"184":{"skill":"crafting","level":30,"qty":1,"inputs":[[4,1],[180,1]]},"185":{"skill":"crafting","level":55,"qty":1,"inputs":[[6,1],[180,1]]},"186":{"skill":"crafting","level":85,"qty":1,"inputs":[[44,1],[180,2]]},"220":{"skill":"herblore","level":1,"qty":1,"inputs":[[193,1],[240,1]]},"221":{"skill":"herblore","level":35,"qty":1,"inputs":[[194,1],[243,1]]},"222":{"skill":"herblore","level":60,"qty":1,"inputs":[[195,1],[244,1]]},"223":{"skill":"herblore","level":80,"qty":1,"inputs":[[194,1],[195,1],[246,1]]},"224":{"skill":"herblore","level":95,"qty":1,"inputs":[[195,1],[249,1]]},"225":{"skill":"herblore","level":20,"qty":1,"inputs":[[193,1],[242,1]]},"226":{"skill":"herblore","level":50,"qty":1,"inputs":[[194,1],[244,1]]},"227":{"skill":"herblore","level":70,"qty":1,"inputs":[[195,1],[245,1]]},"260":{"skill":"crafting","level":1,"qty":1,"inputs":[[240,2]]},"261":{"skill":"crafting","level":1,"qty":1,"inputs":[[240,5]]},"262":{"skill":"crafting","level":1,"qty":1,"inputs":[[240,3]]},"263":{"skill":"crafting","level":15,"qty":1,"inputs":[[241,2]]},"264":{"skill":"crafting","level":15,"qty":1,"inputs":[[241,5]]},"265":{"skill":"crafting","level":15,"qty":1,"inputs":[[241,3]]},"266":{"skill":"crafting","level":30,"qty":1,"inputs":[[242,2]]},"267":{"skill":"crafting","level":30,"qty":1,"inputs":[[242,5]]},"268":{"skill":"crafting","level":30,"qty":1,"inputs":[[242,3]]},"269":{"skill":"crafting","level":60,"qty":1,"inputs":[[245,2]]},"270":{"skill":"crafting","level":60,"qty":1,"inputs":[[245,5]]},"271":{"skill":"crafting","level":60,"qty":1,"inputs":[[245,3]]},"272":{"skill":"crafting","level":85,"qty":1,"inputs":[[247,2]]},"273":{"skill":"crafting","level":85,"qty":1,"inputs":[[247,5]]},"274":{"skill":"crafting","level":85,"qty":1,"inputs":[[247,3]]},"304":{"skill":"crafting","level":1,"qty":1,"inputs":[[300,2]]},"305":{"skill":"crafting","level":1,"qty":1,"inputs":[[300,5]]},"306":{"skill":"crafting","level":1,"qty":1,"inputs":[[300,3]]},"307":{"skill":"crafting","level":25,"qty":1,"inputs":[[301,2]]},"308":{"skill":"crafting","level":25,"qty":1,"inputs":[[301,5]]},"309":{"skill":"crafting","level":25,"qty":1,"inputs":[[301,3]]},"310":{"skill":"crafting","level":50,"qty":1,"inputs":[[302,2]]},"311":{"skill":"crafting","level":50,"qty":1,"inputs":[[302,5]]},"312":{"skill":"crafting","level":50,"qty":1,"inputs":[[302,3]]},"313":{"skill":"crafting","level":75,"qty":1,"inputs":[[303,2]]},"314":{"skill":"crafting","level":75,"qty":1,"inputs":[[303,5]]},"315":{"skill":"crafting","level":75,"qty":1,"inputs":[[303,3]]},"323":{"skill":"crafting","level":5,"qty":1,"inputs":[[240,4]]},"324":{"skill":"crafting","level":25,"qty":1,"inputs":[[241,2],[202,1]]},"325":{"skill":"crafting","level":45,"qty":1,"inputs":[[242,2],[203,1]]},"326":{"skill":"crafting","level":65,"qty":1,"inputs":[[243,2],[204,1]]},"327":{"skill":"crafting","level":85,"qty":1,"inputs":[[247,2],[206,1]]},"329":{"skill":"fletching","level":1,"qty":1,"inputs":[[240,2],[10,1]]},"330":{"skill":"fletching","level":15,"qty":1,"inputs":[[241,2],[11,1]]},"331":{"skill":"fletching","level":30,"qty":1,"inputs":[[242,2],[12,1]]},"332":{"skill":"fletching","level":60,"qty":1,"inputs":[[245,2],[13,1]]},"333":{"skill":"fletching","level":85,"qty":1,"inputs":[[247,2],[14,1]]},"334":{"skill":"crafting","level":1,"qty":1,"inputs":[[300,3]]},"335":{"skill":"crafting","level":25,"qty":1,"inputs":[[301,3],[241,1]]},"336":{"skill":"crafting","level":50,"qty":1,"inputs":[[302,3],[244,1]]},"337":{"skill":"crafting","level":75,"qty":1,"inputs":[[303,3],[246,2]]},"338":{"skill":"crafting","level":95,"qty":1,"inputs":[[248,2]]},"339":{"skill":"crafting","level":95,"qty":1,"inputs":[[248,5]]},"340":{"skill":"crafting","level":95,"qty":1,"inputs":[[248,3]]},"344":{"skill":"crafting","level":90,"qty":1,"inputs":[[303,2],[250,1]]},"345":{"skill":"crafting","level":90,"qty":1,"inputs":[[303,5],[250,3]]},"346":{"skill":"crafting","level":90,"qty":1,"inputs":[[303,3],[250,2]]},"347":{"skill":"fletching","level":95,"qty":1,"inputs":[[248,2],[15,1]]},"349":{"skill":"crafting","level":90,"qty":1,"inputs":[[303,3],[250,2]]},"357":{"skill":"crafting","level":95,"qty":1,"inputs":[[355,1],[180,2]]},"358":{"skill":"crafting","level":95,"qty":1,"inputs":[[356,1],[180,2]]},"360":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,1]]},"361":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,1]]},"362":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,1]]},"363":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,1]]},"364":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,1]]},"365":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,2]]},"366":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,2]]},"367":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,2]]},"368":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,2]]},"369":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,2]]},"370":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,1]]},"371":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,1]]},"372":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,1]]},"373":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,1]]},"374":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,1]]},"375":{"skill":"crafting","level":1,"qty":1,"inputs":[[40,1]]},"376":{"skill":"crafting","level":15,"qty":1,"inputs":[[41,1]]},"377":{"skill":"crafting","level":30,"qty":1,"inputs":[[42,1]]},"378":{"skill":"crafting","level":60,"qty":1,"inputs":[[43,1]]},"379":{"skill":"crafting","level":85,"qty":1,"inputs":[[44,1]]},"380":{"skill":"crafting","level":1,"qty":1,"inputs":[[40,2]]},"381":{"skill":"crafting","level":15,"qty":1,"inputs":[[41,2]]},"382":{"skill":"crafting","level":30,"qty":1,"inputs":[[42,2]]},"383":{"skill":"crafting","level":60,"qty":1,"inputs":[[43,2]]},"384":{"skill":"crafting","level":85,"qty":1,"inputs":[[44,2]]},"385":{"skill":"fletching","level":1,"qty":1,"inputs":[[40,1],[10,2]]},"386":{"skill":"fletching","level":15,"qty":1,"inputs":[[41,1],[11,2]]},"387":{"skill":"fletching","level":30,"qty":1,"inputs":[[42,1],[12,2]]},"388":{"skill":"fletching","level":60,"qty":1,"inputs":[[43,1],[14,2]]},"389":{"skill":"fletching","level":85,"qty":1,"inputs":[[44,1],[15,2]]},"390":{"skill":"smithing","level":1,"qty":1,"inputs":[[40,2]]},"391":{"skill":"smithing","level":15,"qty":1,"inputs":[[41,2]]},"392":{"skill":"smithing","level":30,"qty":1,"inputs":[[42,2]]},"393":{"skill":"smithing","level":60,"qty":1,"inputs":[[43,2]]},"394":{"skill":"smithing","level":85,"qty":1,"inputs":[[44,2]]},"701":{"skill":"crafting","level":20,"qty":1,"inputs":[[7,25],[700,1]]},"702":{"skill":"crafting","level":45,"qty":1,"inputs":[[208,20],[700,1]]},"703":{"skill":"crafting","level":55,"qty":1,"inputs":[[302,25],[700,1]]},"704":{"skill":"crafting","level":70,"qty":1,"inputs":[[100,5],[40,10],[700,2]]},"705":{"skill":"crafting","level":85,"qty":1,"inputs":[[251,3],[8,10],[700,3]]},"770":{"skill":"crafting","level":1,"qty":1,"inputs":[[40,2],[180,1]]},"771":{"skill":"crafting","level":15,"qty":1,"inputs":[[41,2],[180,1]]},"772":{"skill":"crafting","level":30,"qty":1,"inputs":[[42,2],[180,1]]},"773":{"skill":"crafting","level":60,"qty":1,"inputs":[[43,2],[180,1]]},"774":{"skill":"crafting","level":85,"qty":1,"inputs":[[44,2],[180,1]]},"909":{"skill":"alchemy","level":50,"qty":1,"inputs":[[992,1],[779,600]]},"962":{"skill":"smithing","level":30,"qty":10,"inputs":[[42,3]]},"963":{"skill":"smithing","level":60,"qty":10,"inputs":[[43,3]]},"964":{"skill":"smithing","level":85,"qty":10,"inputs":[[44,3]]},"965":{"skill":"fletching","level":45,"qty":10,"inputs":[[13,6],[245,3]]},"966":{"skill":"fletching","level":60,"qty":10,"inputs":[[14,6],[248,3]]},"967":{"skill":"fletching","level":75,"qty":10,"inputs":[[15,6],[251,3]]},"968":{"skill":"crafting","level":40,"qty":10,"inputs":[[100,3],[243,6]]},"969":{"skill":"crafting","level":60,"qty":10,"inputs":[[100,3],[249,6]]},"970":{"skill":"crafting","level":80,"qty":10,"inputs":[[100,3],[250,6]]},"1040":{"skill":"smithing","level":1,"qty":1,"inputs":[[1001,1],[1002,1]]},"1041":{"skill":"smithing","level":15,"qty":1,"inputs":[[1003,1]]},"1042":{"skill":"smithing","level":30,"qty":1,"inputs":[[1003,1],[5,2]]},"1043":{"skill":"smithing","level":60,"qty":1,"inputs":[[1007,1],[5,3]]},"1044":{"skill":"smithing","level":85,"qty":1,"inputs":[[1008,1],[5,4]]},"1060":{"skill":"cooking","level":1,"qty":1,"inputs":[[1020,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":26}},"1061":{"skill":"cooking","level":5,"qty":1,"inputs":[[1021,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":30}},"1062":{"skill":"cooking","level":20,"qty":1,"inputs":[[1022,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":45}},"1063":{"skill":"cooking","level":30,"qty":1,"inputs":[[1023,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":55}},"1064":{"skill":"cooking","level":45,"qty":1,"inputs":[[1024,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":70}},"1065":{"skill":"cooking","level":60,"qty":1,"inputs":[[1025,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":85}},"1066":{"skill":"cooking","level":75,"qty":1,"inputs":[[1026,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":100}},"1067":{"skill":"cooking","level":90,"qty":1,"inputs":[[1027,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":115}},"1080":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,2]]},"1081":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,2]]},"1082":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,2]]},"1083":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,2]]},"1084":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,2]]},"1085":{"skill":"fletching","level":1,"qty":1,"inputs":[[1040,1],[1010,1]]},"1086":{"skill":"fletching","level":15,"qty":1,"inputs":[[1041,1],[1011,1]]},"1087":{"skill":"fletching","level":30,"qty":1,"inputs":[[1042,1],[1012,1]]},"1088":{"skill":"fletching","level":60,"qty":1,"inputs":[[1043,1],[1014,1]]},"1089":{"skill":"fletching","level":85,"qty":1,"inputs":[[1044,1],[1015,1]]},"1090":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,2]]},"1091":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,2]]},"1092":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,2]]},"1093":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,2]]},"1094":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,2]]},"1110":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,1]]},"1111":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,1]]},"1112":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,1]]},"1113":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,1]]},"1114":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,1]]},"1115":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,3]]},"1116":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,3]]},"1117":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,3]]},"1118":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,3]]},"1119":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,3]]},"1120":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,2]]},"1121":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,2]]},"1122":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,2]]},"1123":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,2]]},"1124":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,2]]},"1125":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,5]]},"1126":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,5]]},"1127":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,5]]},"1128":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,5]]},"1129":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,5]]},"1130":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,4]]},"1131":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,4]]},"1132":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,4]]},"1133":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,4]]},"1134":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,4]]},"1140":{"skill":"fletching","level":1,"qty":1,"inputs":[[1010,1]]},"1141":{"skill":"fletching","level":15,"qty":1,"inputs":[[1011,1]]},"1142":{"skill":"fletching","level":30,"qty":1,"inputs":[[1012,1]]},"1143":{"skill":"fletching","level":45,"qty":1,"inputs":[[1013,1]]},"1144":{"skill":"fletching","level":60,"qty":1,"inputs":[[1014,1]]},"1145":{"skill":"fletching","level":75,"qty":1,"inputs":[[1015,1]]},"1146":{"skill":"fletching","level":1,"qty":1,"inputs":[[1010,2]]},"1147":{"skill":"fletching","level":15,"qty":1,"inputs":[[1011,2]]},"1148":{"skill":"fletching","level":30,"qty":1,"inputs":[[1012,2]]},"1149":{"skill":"fletching","level":45,"qty":1,"inputs":[[1013,2]]},"1150":{"skill":"fletching","level":60,"qty":1,"inputs":[[1014,2]]},"1151":{"skill":"fletching","level":75,"qty":1,"inputs":[[1015,2]]},"1152":{"skill":"fletching","level":1,"qty":1,"inputs":[[1010,2]]},"1153":{"skill":"fletching","level":15,"qty":1,"inputs":[[1011,2]]},"1154":{"skill":"fletching","level":30,"qty":1,"inputs":[[1012,2]]},"1155":{"skill":"fletching","level":45,"qty":1,"inputs":[[1013,2]]},"1156":{"skill":"fletching","level":60,"qty":1,"inputs":[[1014,2]]},"1157":{"skill":"fletching","level":75,"qty":1,"inputs":[[1015,2]]},"1180":{"skill":"crafting","level":1,"qty":1,"inputs":[[1100,1]]},"1181":{"skill":"crafting","level":20,"qty":1,"inputs":[[1004,1],[1180,1]]},"1182":{"skill":"crafting","level":45,"qty":1,"inputs":[[1006,1],[1180,1]]},"1183":{"skill":"crafting","level":75,"qty":1,"inputs":[[1044,1],[1180,2]]},"1184":{"skill":"crafting","level":30,"qty":1,"inputs":[[1004,1],[1180,1]]},"1185":{"skill":"crafting","level":55,"qty":1,"inputs":[[1006,1],[1180,1]]},"1186":{"skill":"crafting","level":85,"qty":1,"inputs":[[1044,1],[1180,2]]},"1220":{"skill":"herblore","level":1,"qty":1,"inputs":[[1193,1],[1240,1]]},"1221":{"skill":"herblore","level":35,"qty":1,"inputs":[[1194,1],[1243,1]]},"1222":{"skill":"herblore","level":60,"qty":1,"inputs":[[1195,1],[1244,1]]},"1223":{"skill":"herblore","level":80,"qty":1,"inputs":[[1194,1],[1195,1],[1246,1]]},"1224":{"skill":"herblore","level":95,"qty":1,"inputs":[[1195,1],[1249,1]]},"1225":{"skill":"herblore","level":20,"qty":1,"inputs":[[1193,1],[1242,1]]},"1226":{"skill":"herblore","level":50,"qty":1,"inputs":[[1194,1],[1244,1]]},"1227":{"skill":"herblore","level":70,"qty":1,"inputs":[[1195,1],[1245,1]]},"1260":{"skill":"crafting","level":1,"qty":1,"inputs":[[1240,2]]},"1261":{"skill":"crafting","level":1,"qty":1,"inputs":[[1240,5]]},"1262":{"skill":"crafting","level":1,"qty":1,"inputs":[[1240,3]]},"1263":{"skill":"crafting","level":15,"qty":1,"inputs":[[1241,2]]},"1264":{"skill":"crafting","level":15,"qty":1,"inputs":[[1241,5]]},"1265":{"skill":"crafting","level":15,"qty":1,"inputs":[[1241,3]]},"1266":{"skill":"crafting","level":30,"qty":1,"inputs":[[1242,2]]},"1267":{"skill":"crafting","level":30,"qty":1,"inputs":[[1242,5]]},"1268":{"skill":"crafting","level":30,"qty":1,"inputs":[[1242,3]]},"1269":{"skill":"crafting","level":60,"qty":1,"inputs":[[1245,2]]},"1270":{"skill":"crafting","level":60,"qty":1,"inputs":[[1245,5]]},"1271":{"skill":"crafting","level":60,"qty":1,"inputs":[[1245,3]]},"1272":{"skill":"crafting","level":85,"qty":1,"inputs":[[1247,2]]},"1273":{"skill":"crafting","level":85,"qty":1,"inputs":[[1247,5]]},"1274":{"skill":"crafting","level":85,"qty":1,"inputs":[[1247,3]]},"1304":{"skill":"crafting","level":1,"qty":1,"inputs":[[1300,2]]},"1305":{"skill":"crafting","level":1,"qty":1,"inputs":[[1300,5]]},"1306":{"skill":"crafting","level":1,"qty":1,"inputs":[[1300,3]]},"1307":{"skill":"crafting","level":25,"qty":1,"inputs":[[1301,2]]},"1308":{"skill":"crafting","level":25,"qty":1,"inputs":[[1301,5]]},"1309":{"skill":"crafting","level":25,"qty":1,"inputs":[[1301,3]]},"1310":{"skill":"crafting","level":50,"qty":1,"inputs":[[1302,2]]},"1311":{"skill":"crafting","level":50,"qty":1,"inputs":[[1302,5]]},"1312":{"skill":"crafting","level":50,"qty":1,"inputs":[[1302,3]]},"1313":{"skill":"crafting","level":75,"qty":1,"inputs":[[1303,2]]},"1314":{"skill":"crafting","level":75,"qty":1,"inputs":[[1303,5]]},"1315":{"skill":"crafting","level":75,"qty":1,"inputs":[[1303,3]]},"1323":{"skill":"crafting","level":5,"qty":1,"inputs":[[1240,4]]},"1324":{"skill":"crafting","level":25,"qty":1,"inputs":[[1241,2],[202,1]]},"1325":{"skill":"crafting","level":45,"qty":1,"inputs":[[1242,2],[203,1]]},"1326":{"skill":"crafting","level":65,"qty":1,"inputs":[[1243,2],[204,1]]},"1327":{"skill":"crafting","level":85,"qty":1,"inputs":[[1247,2],[206,1]]},"1329":{"skill":"fletching","level":1,"qty":1,"inputs":[[1240,2],[1010,1]]},"1330":{"skill":"fletching","level":15,"qty":1,"inputs":[[1241,2],[1011,1]]},"1331":{"skill":"fletching","level":30,"qty":1,"inputs":[[1242,2],[1012,1]]},"1332":{"skill":"fletching","level":60,"qty":1,"inputs":[[1245,2],[1013,1]]},"1333":{"skill":"fletching","level":85,"qty":1,"inputs":[[1247,2],[1014,1]]},"1334":{"skill":"crafting","level":1,"qty":1,"inputs":[[1300,3]]},"1335":{"skill":"crafting","level":25,"qty":1,"inputs":[[1301,3],[1241,1]]},"1336":{"skill":"crafting","level":50,"qty":1,"inputs":[[1302,3],[1244,1]]},"1337":{"skill":"crafting","level":75,"qty":1,"inputs":[[1303,3],[1246,2]]},"1338":{"skill":"crafting","level":95,"qty":1,"inputs":[[1248,2]]},"1339":{"skill":"crafting","level":95,"qty":1,"inputs":[[1248,5]]},"1340":{"skill":"crafting","level":95,"qty":1,"inputs":[[1248,3]]},"1344":{"skill":"crafting","level":90,"qty":1,"inputs":[[1303,2],[1250,1]]},"1345":{"skill":"crafting","level":90,"qty":1,"inputs":[[1303,5],[1250,3]]},"1346":{"skill":"crafting","level":90,"qty":1,"inputs":[[1303,3],[1250,2]]},"1347":{"skill":"fletching","level":95,"qty":1,"inputs":[[1248,2],[1015,1]]},"1349":{"skill":"crafting","level":90,"qty":1,"inputs":[[1303,3],[1250,2]]},"1357":{"skill":"crafting","level":95,"qty":1,"inputs":[[355,1],[1180,2]]},"1358":{"skill":"crafting","level":95,"qty":1,"inputs":[[356,1],[1180,2]]},"1360":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,1]]},"1361":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,1]]},"1362":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,1]]},"1363":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,1]]},"1364":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,1]]},"1365":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,2]]},"1366":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,2]]},"1367":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,2]]},"1368":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,2]]},"1369":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,2]]},"1370":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,1]]},"1371":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,1]]},"1372":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,1]]},"1373":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,1]]},"1374":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,1]]},"1375":{"skill":"crafting","level":1,"qty":1,"inputs":[[1040,1]]},"1376":{"skill":"crafting","level":15,"qty":1,"inputs":[[1041,1]]},"1377":{"skill":"crafting","level":30,"qty":1,"inputs":[[1042,1]]},"1378":{"skill":"crafting","level":60,"qty":1,"inputs":[[1043,1]]},"1379":{"skill":"crafting","level":85,"qty":1,"inputs":[[1044,1]]},"1380":{"skill":"crafting","level":1,"qty":1,"inputs":[[1040,2]]},"1381":{"skill":"crafting","level":15,"qty":1,"inputs":[[1041,2]]},"1382":{"skill":"crafting","level":30,"qty":1,"inputs":[[1042,2]]},"1383":{"skill":"crafting","level":60,"qty":1,"inputs":[[1043,2]]},"1384":{"skill":"crafting","level":85,"qty":1,"inputs":[[1044,2]]},"1385":{"skill":"fletching","level":1,"qty":1,"inputs":[[1040,1],[1010,2]]},"1386":{"skill":"fletching","level":15,"qty":1,"inputs":[[1041,1],[1011,2]]},"1387":{"skill":"fletching","level":30,"qty":1,"inputs":[[1042,1],[1012,2]]},"1388":{"skill":"fletching","level":60,"qty":1,"inputs":[[1043,1],[1014,2]]},"1389":{"skill":"fletching","level":85,"qty":1,"inputs":[[1044,1],[1015,2]]},"1390":{"skill":"smithing","level":1,"qty":1,"inputs":[[1040,2]]},"1391":{"skill":"smithing","level":15,"qty":1,"inputs":[[1041,2]]},"1392":{"skill":"smithing","level":30,"qty":1,"inputs":[[1042,2]]},"1393":{"skill":"smithing","level":60,"qty":1,"inputs":[[1043,2]]},"1394":{"skill":"smithing","level":85,"qty":1,"inputs":[[1044,2]]},"1701":{"skill":"crafting","level":20,"qty":1,"inputs":[[1007,25],[700,1]]},"1703":{"skill":"crafting","level":55,"qty":1,"inputs":[[1302,25],[700,1]]},"1704":{"skill":"crafting","level":70,"qty":1,"inputs":[[1100,5],[1040,10],[700,2]]},"1705":{"skill":"crafting","level":85,"qty":1,"inputs":[[1251,3],[1008,10],[700,3]]},"1770":{"skill":"crafting","level":1,"qty":1,"inputs":[[1040,2],[1180,1]]},"1771":{"skill":"crafting","level":15,"qty":1,"inputs":[[1041,2],[1180,1]]},"1772":{"skill":"crafting","level":30,"qty":1,"inputs":[[1042,2],[1180,1]]},"1773":{"skill":"crafting","level":60,"qty":1,"inputs":[[1043,2],[1180,1]]},"1774":{"skill":"crafting","level":85,"qty":1,"inputs":[[1044,2],[1180,1]]},"1909":{"skill":"alchemy","level":60,"qty":1,"inputs":[[1992,1],[779,1000]]},"1962":{"skill":"smithing","level":30,"qty":10,"inputs":[[1042,3]]},"1963":{"skill":"smithing","level":60,"qty":10,"inputs":[[1043,3]]},"1964":{"skill":"smithing","level":85,"qty":10,"inputs":[[1044,3]]},"1965":{"skill":"fletching","level":45,"qty":10,"inputs":[[1013,6],[1245,3]]},"1966":{"skill":"fletching","level":60,"qty":10,"inputs":[[1014,6],[1248,3]]},"1967":{"skill":"fletching","level":75,"qty":10,"inputs":[[1015,6],[1251,3]]},"1968":{"skill":"crafting","level":40,"qty":10,"inputs":[[1100,3],[1243,6]]},"1969":{"skill":"crafting","level":60,"qty":10,"inputs":[[1100,3],[1249,6]]},"1970":{"skill":"crafting","level":80,"qty":10,"inputs":[[1100,3],[1250,6]]},"2040":{"skill":"smithing","level":1,"qty":1,"inputs":[[2001,1],[2002,1]]},"2041":{"skill":"smithing","level":15,"qty":1,"inputs":[[2003,1]]},"2042":{"skill":"smithing","level":30,"qty":1,"inputs":[[2003,1],[5,2]]},"2043":{"skill":"smithing","level":60,"qty":1,"inputs":[[2007,1],[5,3]]},"2044":{"skill":"smithing","level":85,"qty":1,"inputs":[[2008,1],[5,4]]},"2060":{"skill":"cooking","level":1,"qty":1,"inputs":[[2020,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":26}},"2061":{"skill":"cooking","level":5,"qty":1,"inputs":[[2021,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":30}},"2062":{"skill":"cooking","level":20,"qty":1,"inputs":[[2022,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":45}},"2063":{"skill":"cooking","level":30,"qty":1,"inputs":[[2023,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":55}},"2064":{"skill":"cooking","level":45,"qty":1,"inputs":[[2024,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":70}},"2065":{"skill":"cooking","level":60,"qty":1,"inputs":[[2025,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":85}},"2066":{"skill":"cooking","level":75,"qty":1,"inputs":[[2026,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":100}},"2067":{"skill":"cooking","level":90,"qty":1,"inputs":[[2027,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":115}},"2080":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,2]]},"2081":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,2]]},"2082":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,2]]},"2083":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,2]]},"2084":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,2]]},"2085":{"skill":"fletching","level":1,"qty":1,"inputs":[[2040,1],[2010,1]]},"2086":{"skill":"fletching","level":15,"qty":1,"inputs":[[2041,1],[2011,1]]},"2087":{"skill":"fletching","level":30,"qty":1,"inputs":[[2042,1],[2012,1]]},"2088":{"skill":"fletching","level":60,"qty":1,"inputs":[[2043,1],[2014,1]]},"2089":{"skill":"fletching","level":85,"qty":1,"inputs":[[2044,1],[2015,1]]},"2090":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,2]]},"2091":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,2]]},"2092":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,2]]},"2093":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,2]]},"2094":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,2]]},"2110":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,1]]},"2111":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,1]]},"2112":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,1]]},"2113":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,1]]},"2114":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,1]]},"2115":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,3]]},"2116":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,3]]},"2117":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,3]]},"2118":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,3]]},"2119":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,3]]},"2120":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,2]]},"2121":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,2]]},"2122":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,2]]},"2123":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,2]]},"2124":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,2]]},"2125":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,5]]},"2126":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,5]]},"2127":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,5]]},"2128":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,5]]},"2129":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,5]]},"2130":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,4]]},"2131":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,4]]},"2132":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,4]]},"2133":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,4]]},"2134":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,4]]},"2140":{"skill":"fletching","level":1,"qty":1,"inputs":[[2010,1]]},"2141":{"skill":"fletching","level":15,"qty":1,"inputs":[[2011,1]]},"2142":{"skill":"fletching","level":30,"qty":1,"inputs":[[2012,1]]},"2143":{"skill":"fletching","level":45,"qty":1,"inputs":[[2013,1]]},"2144":{"skill":"fletching","level":60,"qty":1,"inputs":[[2014,1]]},"2145":{"skill":"fletching","level":75,"qty":1,"inputs":[[2015,1]]},"2146":{"skill":"fletching","level":1,"qty":1,"inputs":[[2010,2]]},"2147":{"skill":"fletching","level":15,"qty":1,"inputs":[[2011,2]]},"2148":{"skill":"fletching","level":30,"qty":1,"inputs":[[2012,2]]},"2149":{"skill":"fletching","level":45,"qty":1,"inputs":[[2013,2]]},"2150":{"skill":"fletching","level":60,"qty":1,"inputs":[[2014,2]]},"2151":{"skill":"fletching","level":75,"qty":1,"inputs":[[2015,2]]},"2152":{"skill":"fletching","level":1,"qty":1,"inputs":[[2010,2]]},"2153":{"skill":"fletching","level":15,"qty":1,"inputs":[[2011,2]]},"2154":{"skill":"fletching","level":30,"qty":1,"inputs":[[2012,2]]},"2155":{"skill":"fletching","level":45,"qty":1,"inputs":[[2013,2]]},"2156":{"skill":"fletching","level":60,"qty":1,"inputs":[[2014,2]]},"2157":{"skill":"fletching","level":75,"qty":1,"inputs":[[2015,2]]},"2180":{"skill":"crafting","level":1,"qty":1,"inputs":[[2100,1]]},"2181":{"skill":"crafting","level":20,"qty":1,"inputs":[[2004,1],[2180,1]]},"2182":{"skill":"crafting","level":45,"qty":1,"inputs":[[2006,1],[2180,1]]},"2183":{"skill":"crafting","level":75,"qty":1,"inputs":[[2044,1],[2180,2]]},"2184":{"skill":"crafting","level":30,"qty":1,"inputs":[[2004,1],[2180,1]]},"2185":{"skill":"crafting","level":55,"qty":1,"inputs":[[2006,1],[2180,1]]},"2186":{"skill":"crafting","level":85,"qty":1,"inputs":[[2044,1],[2180,2]]},"2220":{"skill":"herblore","level":1,"qty":1,"inputs":[[2193,1],[2240,1]]},"2221":{"skill":"herblore","level":35,"qty":1,"inputs":[[2194,1],[2243,1]]},"2222":{"skill":"herblore","level":60,"qty":1,"inputs":[[2195,1],[2244,1]]},"2223":{"skill":"herblore","level":80,"qty":1,"inputs":[[2194,1],[2195,1],[2246,1]]},"2224":{"skill":"herblore","level":95,"qty":1,"inputs":[[2195,1],[2249,1]]},"2225":{"skill":"herblore","level":20,"qty":1,"inputs":[[2193,1],[2242,1]]},"2226":{"skill":"herblore","level":50,"qty":1,"inputs":[[2194,1],[2244,1]]},"2227":{"skill":"herblore","level":70,"qty":1,"inputs":[[2195,1],[2245,1]]},"2260":{"skill":"crafting","level":1,"qty":1,"inputs":[[2240,2]]},"2261":{"skill":"crafting","level":1,"qty":1,"inputs":[[2240,5]]},"2262":{"skill":"crafting","level":1,"qty":1,"inputs":[[2240,3]]},"2263":{"skill":"crafting","level":15,"qty":1,"inputs":[[2241,2]]},"2264":{"skill":"crafting","level":15,"qty":1,"inputs":[[2241,5]]},"2265":{"skill":"crafting","level":15,"qty":1,"inputs":[[2241,3]]},"2266":{"skill":"crafting","level":30,"qty":1,"inputs":[[2242,2]]},"2267":{"skill":"crafting","level":30,"qty":1,"inputs":[[2242,5]]},"2268":{"skill":"crafting","level":30,"qty":1,"inputs":[[2242,3]]},"2269":{"skill":"crafting","level":60,"qty":1,"inputs":[[2245,2]]},"2270":{"skill":"crafting","level":60,"qty":1,"inputs":[[2245,5]]},"2271":{"skill":"crafting","level":60,"qty":1,"inputs":[[2245,3]]},"2272":{"skill":"crafting","level":85,"qty":1,"inputs":[[2247,2]]},"2273":{"skill":"crafting","level":85,"qty":1,"inputs":[[2247,5]]},"2274":{"skill":"crafting","level":85,"qty":1,"inputs":[[2247,3]]},"2304":{"skill":"crafting","level":1,"qty":1,"inputs":[[2300,2]]},"2305":{"skill":"crafting","level":1,"qty":1,"inputs":[[2300,5]]},"2306":{"skill":"crafting","level":1,"qty":1,"inputs":[[2300,3]]},"2307":{"skill":"crafting","level":25,"qty":1,"inputs":[[2301,2]]},"2308":{"skill":"crafting","level":25,"qty":1,"inputs":[[2301,5]]},"2309":{"skill":"crafting","level":25,"qty":1,"inputs":[[2301,3]]},"2310":{"skill":"crafting","level":50,"qty":1,"inputs":[[2302,2]]},"2311":{"skill":"crafting","level":50,"qty":1,"inputs":[[2302,5]]},"2312":{"skill":"crafting","level":50,"qty":1,"inputs":[[2302,3]]},"2313":{"skill":"crafting","level":75,"qty":1,"inputs":[[2303,2]]},"2314":{"skill":"crafting","level":75,"qty":1,"inputs":[[2303,5]]},"2315":{"skill":"crafting","level":75,"qty":1,"inputs":[[2303,3]]},"2323":{"skill":"crafting","level":5,"qty":1,"inputs":[[2240,4]]},"2324":{"skill":"crafting","level":25,"qty":1,"inputs":[[2241,2],[202,1]]},"2325":{"skill":"crafting","level":45,"qty":1,"inputs":[[2242,2],[203,1]]},"2326":{"skill":"crafting","level":65,"qty":1,"inputs":[[2243,2],[204,1]]},"2327":{"skill":"crafting","level":85,"qty":1,"inputs":[[2247,2],[206,1]]},"2329":{"skill":"fletching","level":1,"qty":1,"inputs":[[2240,2],[2010,1]]},"2330":{"skill":"fletching","level":15,"qty":1,"inputs":[[2241,2],[2011,1]]},"2331":{"skill":"fletching","level":30,"qty":1,"inputs":[[2242,2],[2012,1]]},"2332":{"skill":"fletching","level":60,"qty":1,"inputs":[[2245,2],[2013,1]]},"2333":{"skill":"fletching","level":85,"qty":1,"inputs":[[2247,2],[2014,1]]},"2334":{"skill":"crafting","level":1,"qty":1,"inputs":[[2300,3]]},"2335":{"skill":"crafting","level":25,"qty":1,"inputs":[[2301,3],[2241,1]]},"2336":{"skill":"crafting","level":50,"qty":1,"inputs":[[2302,3],[2244,1]]},"2337":{"skill":"crafting","level":75,"qty":1,"inputs":[[2303,3],[2246,2]]},"2338":{"skill":"crafting","level":95,"qty":1,"inputs":[[2248,2]]},"2339":{"skill":"crafting","level":95,"qty":1,"inputs":[[2248,5]]},"2340":{"skill":"crafting","level":95,"qty":1,"inputs":[[2248,3]]},"2344":{"skill":"crafting","level":90,"qty":1,"inputs":[[2303,2],[2250,1]]},"2345":{"skill":"crafting","level":90,"qty":1,"inputs":[[2303,5],[2250,3]]},"2346":{"skill":"crafting","level":90,"qty":1,"inputs":[[2303,3],[2250,2]]},"2347":{"skill":"fletching","level":95,"qty":1,"inputs":[[2248,2],[2015,1]]},"2349":{"skill":"crafting","level":90,"qty":1,"inputs":[[2303,3],[2250,2]]},"2357":{"skill":"crafting","level":95,"qty":1,"inputs":[[355,1],[2180,2]]},"2358":{"skill":"crafting","level":95,"qty":1,"inputs":[[356,1],[2180,2]]},"2360":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,1]]},"2361":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,1]]},"2362":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,1]]},"2363":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,1]]},"2364":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,1]]},"2365":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,2]]},"2366":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,2]]},"2367":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,2]]},"2368":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,2]]},"2369":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,2]]},"2370":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,1]]},"2371":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,1]]},"2372":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,1]]},"2373":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,1]]},"2374":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,1]]},"2375":{"skill":"crafting","level":1,"qty":1,"inputs":[[2040,1]]},"2376":{"skill":"crafting","level":15,"qty":1,"inputs":[[2041,1]]},"2377":{"skill":"crafting","level":30,"qty":1,"inputs":[[2042,1]]},"2378":{"skill":"crafting","level":60,"qty":1,"inputs":[[2043,1]]},"2379":{"skill":"crafting","level":85,"qty":1,"inputs":[[2044,1]]},"2380":{"skill":"crafting","level":1,"qty":1,"inputs":[[2040,2]]},"2381":{"skill":"crafting","level":15,"qty":1,"inputs":[[2041,2]]},"2382":{"skill":"crafting","level":30,"qty":1,"inputs":[[2042,2]]},"2383":{"skill":"crafting","level":60,"qty":1,"inputs":[[2043,2]]},"2384":{"skill":"crafting","level":85,"qty":1,"inputs":[[2044,2]]},"2385":{"skill":"fletching","level":1,"qty":1,"inputs":[[2040,1],[2010,2]]},"2386":{"skill":"fletching","level":15,"qty":1,"inputs":[[2041,1],[2011,2]]},"2387":{"skill":"fletching","level":30,"qty":1,"inputs":[[2042,1],[2012,2]]},"2388":{"skill":"fletching","level":60,"qty":1,"inputs":[[2043,1],[2014,2]]},"2389":{"skill":"fletching","level":85,"qty":1,"inputs":[[2044,1],[2015,2]]},"2390":{"skill":"smithing","level":1,"qty":1,"inputs":[[2040,2]]},"2391":{"skill":"smithing","level":15,"qty":1,"inputs":[[2041,2]]},"2392":{"skill":"smithing","level":30,"qty":1,"inputs":[[2042,2]]},"2393":{"skill":"smithing","level":60,"qty":1,"inputs":[[2043,2]]},"2394":{"skill":"smithing","level":85,"qty":1,"inputs":[[2044,2]]},"2701":{"skill":"crafting","level":20,"qty":1,"inputs":[[2007,25],[700,1]]},"2703":{"skill":"crafting","level":55,"qty":1,"inputs":[[2302,25],[700,1]]},"2704":{"skill":"crafting","level":70,"qty":1,"inputs":[[2100,5],[2040,10],[700,2]]},"2705":{"skill":"crafting","level":85,"qty":1,"inputs":[[2251,3],[2008,10],[700,3]]},"2770":{"skill":"crafting","level":1,"qty":1,"inputs":[[2040,2],[2180,1]]},"2771":{"skill":"crafting","level":15,"qty":1,"inputs":[[2041,2],[2180,1]]},"2772":{"skill":"crafting","level":30,"qty":1,"inputs":[[2042,2],[2180,1]]},"2773":{"skill":"crafting","level":60,"qty":1,"inputs":[[2043,2],[2180,1]]},"2774":{"skill":"crafting","level":85,"qty":1,"inputs":[[2044,2],[2180,1]]},"2909":{"skill":"alchemy","level":70,"qty":1,"inputs":[[2992,1],[778,1000]]},"2962":{"skill":"smithing","level":30,"qty":10,"inputs":[[2042,3]]},"2963":{"skill":"smithing","level":60,"qty":10,"inputs":[[2043,3]]},"2964":{"skill":"smithing","level":85,"qty":10,"inputs":[[2044,3]]},"2965":{"skill":"fletching","level":45,"qty":10,"inputs":[[2013,6],[2245,3]]},"2966":{"skill":"fletching","level":60,"qty":10,"inputs":[[2014,6],[2248,3]]},"2967":{"skill":"fletching","level":75,"qty":10,"inputs":[[2015,6],[2251,3]]},"2968":{"skill":"crafting","level":40,"qty":10,"inputs":[[2100,3],[2243,6]]},"2969":{"skill":"crafting","level":60,"qty":10,"inputs":[[2100,3],[2249,6]]},"2970":{"skill":"crafting","level":80,"qty":10,"inputs":[[2100,3],[2250,6]]},"3040":{"skill":"smithing","level":1,"qty":1,"inputs":[[3001,1],[3002,1]]},"3041":{"skill":"smithing","level":15,"qty":1,"inputs":[[3003,1]]},"3042":{"skill":"smithing","level":30,"qty":1,"inputs":[[3003,1],[5,2]]},"3043":{"skill":"smithing","level":60,"qty":1,"inputs":[[3007,1],[5,3]]},"3044":{"skill":"smithing","level":85,"qty":1,"inputs":[[3008,1],[5,4]]},"3060":{"skill":"cooking","level":1,"qty":1,"inputs":[[3020,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":26}},"3061":{"skill":"cooking","level":5,"qty":1,"inputs":[[3021,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":30}},"3062":{"skill":"cooking","level":20,"qty":1,"inputs":[[3022,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":45}},"3063":{"skill":"cooking","level":30,"qty":1,"inputs":[[3023,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":55}},"3064":{"skill":"cooking","level":45,"qty":1,"inputs":[[3024,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":70}},"3065":{"skill":"cooking","level":60,"qty":1,"inputs":[[3025,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":85}},"3066":{"skill":"cooking","level":75,"qty":1,"inputs":[[3026,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":100}},"3067":{"skill":"cooking","level":90,"qty":1,"inputs":[[3027,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":115}},"3080":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,2]]},"3081":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,2]]},"3082":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,2]]},"3083":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,2]]},"3084":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,2]]},"3085":{"skill":"fletching","level":1,"qty":1,"inputs":[[3040,1],[3010,1]]},"3086":{"skill":"fletching","level":15,"qty":1,"inputs":[[3041,1],[3011,1]]},"3087":{"skill":"fletching","level":30,"qty":1,"inputs":[[3042,1],[3012,1]]},"3088":{"skill":"fletching","level":60,"qty":1,"inputs":[[3043,1],[3014,1]]},"3089":{"skill":"fletching","level":85,"qty":1,"inputs":[[3044,1],[3015,1]]},"3090":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,2]]},"3091":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,2]]},"3092":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,2]]},"3093":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,2]]},"3094":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,2]]},"3110":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,1]]},"3111":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,1]]},"3112":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,1]]},"3113":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,1]]},"3114":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,1]]},"3115":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,3]]},"3116":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,3]]},"3117":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,3]]},"3118":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,3]]},"3119":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,3]]},"3120":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,2]]},"3121":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,2]]},"3122":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,2]]},"3123":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,2]]},"3124":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,2]]},"3125":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,5]]},"3126":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,5]]},"3127":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,5]]},"3128":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,5]]},"3129":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,5]]},"3130":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,4]]},"3131":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,4]]},"3132":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,4]]},"3133":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,4]]},"3134":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,4]]},"3140":{"skill":"fletching","level":1,"qty":1,"inputs":[[3010,1]]},"3141":{"skill":"fletching","level":15,"qty":1,"inputs":[[3011,1]]},"3142":{"skill":"fletching","level":30,"qty":1,"inputs":[[3012,1]]},"3143":{"skill":"fletching","level":45,"qty":1,"inputs":[[3013,1]]},"3144":{"skill":"fletching","level":60,"qty":1,"inputs":[[3014,1]]},"3145":{"skill":"fletching","level":75,"qty":1,"inputs":[[3015,1]]},"3146":{"skill":"fletching","level":1,"qty":1,"inputs":[[3010,2]]},"3147":{"skill":"fletching","level":15,"qty":1,"inputs":[[3011,2]]},"3148":{"skill":"fletching","level":30,"qty":1,"inputs":[[3012,2]]},"3149":{"skill":"fletching","level":45,"qty":1,"inputs":[[3013,2]]},"3150":{"skill":"fletching","level":60,"qty":1,"inputs":[[3014,2]]},"3151":{"skill":"fletching","level":75,"qty":1,"inputs":[[3015,2]]},"3152":{"skill":"fletching","level":1,"qty":1,"inputs":[[3010,2]]},"3153":{"skill":"fletching","level":15,"qty":1,"inputs":[[3011,2]]},"3154":{"skill":"fletching","level":30,"qty":1,"inputs":[[3012,2]]},"3155":{"skill":"fletching","level":45,"qty":1,"inputs":[[3013,2]]},"3156":{"skill":"fletching","level":60,"qty":1,"inputs":[[3014,2]]},"3157":{"skill":"fletching","level":75,"qty":1,"inputs":[[3015,2]]},"3180":{"skill":"crafting","level":1,"qty":1,"inputs":[[3100,1]]},"3181":{"skill":"crafting","level":20,"qty":1,"inputs":[[3004,1],[3180,1]]},"3182":{"skill":"crafting","level":45,"qty":1,"inputs":[[3006,1],[3180,1]]},"3183":{"skill":"crafting","level":75,"qty":1,"inputs":[[3044,1],[3180,2]]},"3184":{"skill":"crafting","level":30,"qty":1,"inputs":[[3004,1],[3180,1]]},"3185":{"skill":"crafting","level":55,"qty":1,"inputs":[[3006,1],[3180,1]]},"3186":{"skill":"crafting","level":85,"qty":1,"inputs":[[3044,1],[3180,2]]},"3220":{"skill":"herblore","level":1,"qty":1,"inputs":[[3193,1],[3240,1]]},"3221":{"skill":"herblore","level":35,"qty":1,"inputs":[[3194,1],[3243,1]]},"3222":{"skill":"herblore","level":60,"qty":1,"inputs":[[3195,1],[3244,1]]},"3223":{"skill":"herblore","level":80,"qty":1,"inputs":[[3194,1],[3195,1],[3246,1]]},"3224":{"skill":"herblore","level":95,"qty":1,"inputs":[[3195,1],[3249,1]]},"3225":{"skill":"herblore","level":20,"qty":1,"inputs":[[3193,1],[3242,1]]},"3226":{"skill":"herblore","level":50,"qty":1,"inputs":[[3194,1],[3244,1]]},"3227":{"skill":"herblore","level":70,"qty":1,"inputs":[[3195,1],[3245,1]]},"3260":{"skill":"crafting","level":1,"qty":1,"inputs":[[3240,2]]},"3261":{"skill":"crafting","level":1,"qty":1,"inputs":[[3240,5]]},"3262":{"skill":"crafting","level":1,"qty":1,"inputs":[[3240,3]]},"3263":{"skill":"crafting","level":15,"qty":1,"inputs":[[3241,2]]},"3264":{"skill":"crafting","level":15,"qty":1,"inputs":[[3241,5]]},"3265":{"skill":"crafting","level":15,"qty":1,"inputs":[[3241,3]]},"3266":{"skill":"crafting","level":30,"qty":1,"inputs":[[3242,2]]},"3267":{"skill":"crafting","level":30,"qty":1,"inputs":[[3242,5]]},"3268":{"skill":"crafting","level":30,"qty":1,"inputs":[[3242,3]]},"3269":{"skill":"crafting","level":60,"qty":1,"inputs":[[3245,2]]},"3270":{"skill":"crafting","level":60,"qty":1,"inputs":[[3245,5]]},"3271":{"skill":"crafting","level":60,"qty":1,"inputs":[[3245,3]]},"3272":{"skill":"crafting","level":85,"qty":1,"inputs":[[3247,2]]},"3273":{"skill":"crafting","level":85,"qty":1,"inputs":[[3247,5]]},"3274":{"skill":"crafting","level":85,"qty":1,"inputs":[[3247,3]]},"3304":{"skill":"crafting","level":1,"qty":1,"inputs":[[3300,2]]},"3305":{"skill":"crafting","level":1,"qty":1,"inputs":[[3300,5]]},"3306":{"skill":"crafting","level":1,"qty":1,"inputs":[[3300,3]]},"3307":{"skill":"crafting","level":25,"qty":1,"inputs":[[3301,2]]},"3308":{"skill":"crafting","level":25,"qty":1,"inputs":[[3301,5]]},"3309":{"skill":"crafting","level":25,"qty":1,"inputs":[[3301,3]]},"3310":{"skill":"crafting","level":50,"qty":1,"inputs":[[3302,2]]},"3311":{"skill":"crafting","level":50,"qty":1,"inputs":[[3302,5]]},"3312":{"skill":"crafting","level":50,"qty":1,"inputs":[[3302,3]]},"3313":{"skill":"crafting","level":75,"qty":1,"inputs":[[3303,2]]},"3314":{"skill":"crafting","level":75,"qty":1,"inputs":[[3303,5]]},"3315":{"skill":"crafting","level":75,"qty":1,"inputs":[[3303,3]]},"3323":{"skill":"crafting","level":5,"qty":1,"inputs":[[3240,4]]},"3324":{"skill":"crafting","level":25,"qty":1,"inputs":[[3241,2],[202,1]]},"3325":{"skill":"crafting","level":45,"qty":1,"inputs":[[3242,2],[203,1]]},"3326":{"skill":"crafting","level":65,"qty":1,"inputs":[[3243,2],[204,1]]},"3327":{"skill":"crafting","level":85,"qty":1,"inputs":[[3247,2],[206,1]]},"3329":{"skill":"fletching","level":1,"qty":1,"inputs":[[3240,2],[3010,1]]},"3330":{"skill":"fletching","level":15,"qty":1,"inputs":[[3241,2],[3011,1]]},"3331":{"skill":"fletching","level":30,"qty":1,"inputs":[[3242,2],[3012,1]]},"3332":{"skill":"fletching","level":60,"qty":1,"inputs":[[3245,2],[3013,1]]},"3333":{"skill":"fletching","level":85,"qty":1,"inputs":[[3247,2],[3014,1]]},"3334":{"skill":"crafting","level":1,"qty":1,"inputs":[[3300,3]]},"3335":{"skill":"crafting","level":25,"qty":1,"inputs":[[3301,3],[3241,1]]},"3336":{"skill":"crafting","level":50,"qty":1,"inputs":[[3302,3],[3244,1]]},"3337":{"skill":"crafting","level":75,"qty":1,"inputs":[[3303,3],[3246,2]]},"3338":{"skill":"crafting","level":95,"qty":1,"inputs":[[3248,2]]},"3339":{"skill":"crafting","level":95,"qty":1,"inputs":[[3248,5]]},"3340":{"skill":"crafting","level":95,"qty":1,"inputs":[[3248,3]]},"3344":{"skill":"crafting","level":90,"qty":1,"inputs":[[3303,2],[3250,1]]},"3345":{"skill":"crafting","level":90,"qty":1,"inputs":[[3303,5],[3250,3]]},"3346":{"skill":"crafting","level":90,"qty":1,"inputs":[[3303,3],[3250,2]]},"3347":{"skill":"fletching","level":95,"qty":1,"inputs":[[3248,2],[3015,1]]},"3349":{"skill":"crafting","level":90,"qty":1,"inputs":[[3303,3],[3250,2]]},"3357":{"skill":"crafting","level":95,"qty":1,"inputs":[[355,1],[3180,2]]},"3358":{"skill":"crafting","level":95,"qty":1,"inputs":[[356,1],[3180,2]]},"3360":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,1]]},"3361":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,1]]},"3362":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,1]]},"3363":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,1]]},"3364":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,1]]},"3365":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,2]]},"3366":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,2]]},"3367":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,2]]},"3368":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,2]]},"3369":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,2]]},"3370":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,1]]},"3371":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,1]]},"3372":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,1]]},"3373":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,1]]},"3374":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,1]]},"3375":{"skill":"crafting","level":1,"qty":1,"inputs":[[3040,1]]},"3376":{"skill":"crafting","level":15,"qty":1,"inputs":[[3041,1]]},"3377":{"skill":"crafting","level":30,"qty":1,"inputs":[[3042,1]]},"3378":{"skill":"crafting","level":60,"qty":1,"inputs":[[3043,1]]},"3379":{"skill":"crafting","level":85,"qty":1,"inputs":[[3044,1]]},"3380":{"skill":"crafting","level":1,"qty":1,"inputs":[[3040,2]]},"3381":{"skill":"crafting","level":15,"qty":1,"inputs":[[3041,2]]},"3382":{"skill":"crafting","level":30,"qty":1,"inputs":[[3042,2]]},"3383":{"skill":"crafting","level":60,"qty":1,"inputs":[[3043,2]]},"3384":{"skill":"crafting","level":85,"qty":1,"inputs":[[3044,2]]},"3385":{"skill":"fletching","level":1,"qty":1,"inputs":[[3040,1],[3010,2]]},"3386":{"skill":"fletching","level":15,"qty":1,"inputs":[[3041,1],[3011,2]]},"3387":{"skill":"fletching","level":30,"qty":1,"inputs":[[3042,1],[3012,2]]},"3388":{"skill":"fletching","level":60,"qty":1,"inputs":[[3043,1],[3014,2]]},"3389":{"skill":"fletching","level":85,"qty":1,"inputs":[[3044,1],[3015,2]]},"3390":{"skill":"smithing","level":1,"qty":1,"inputs":[[3040,2]]},"3391":{"skill":"smithing","level":15,"qty":1,"inputs":[[3041,2]]},"3392":{"skill":"smithing","level":30,"qty":1,"inputs":[[3042,2]]},"3393":{"skill":"smithing","level":60,"qty":1,"inputs":[[3043,2]]},"3394":{"skill":"smithing","level":85,"qty":1,"inputs":[[3044,2]]},"3701":{"skill":"crafting","level":20,"qty":1,"inputs":[[3007,25],[700,1]]},"3703":{"skill":"crafting","level":55,"qty":1,"inputs":[[3302,25],[700,1]]},"3704":{"skill":"crafting","level":70,"qty":1,"inputs":[[3100,5],[3040,10],[700,2]]},"3705":{"skill":"crafting","level":85,"qty":1,"inputs":[[3251,3],[3008,10],[700,3]]},"3770":{"skill":"crafting","level":1,"qty":1,"inputs":[[3040,2],[3180,1]]},"3771":{"skill":"crafting","level":15,"qty":1,"inputs":[[3041,2],[3180,1]]},"3772":{"skill":"crafting","level":30,"qty":1,"inputs":[[3042,2],[3180,1]]},"3773":{"skill":"crafting","level":60,"qty":1,"inputs":[[3043,2],[3180,1]]},"3774":{"skill":"crafting","level":85,"qty":1,"inputs":[[3044,2],[3180,1]]},"3909":{"skill":"alchemy","level":80,"qty":1,"inputs":[[3992,1],[764,2000]]},"3962":{"skill":"smithing","level":30,"qty":10,"inputs":[[3042,3]]},"3963":{"skill":"smithing","level":60,"qty":10,"inputs":[[3043,3]]},"3964":{"skill":"smithing","level":85,"qty":10,"inputs":[[3044,3]]},"3965":{"skill":"fletching","level":45,"qty":10,"inputs":[[3013,6],[3245,3]]},"3966":{"skill":"fletching","level":60,"qty":10,"inputs":[[3014,6],[3248,3]]},"3967":{"skill":"fletching","level":75,"qty":10,"inputs":[[3015,6],[3251,3]]},"3968":{"skill":"crafting","level":40,"qty":10,"inputs":[[3100,3],[3243,6]]},"3969":{"skill":"crafting","level":60,"qty":10,"inputs":[[3100,3],[3249,6]]},"3970":{"skill":"crafting","level":80,"qty":10,"inputs":[[3100,3],[3250,6]]},"4040":{"skill":"smithing","level":1,"qty":1,"inputs":[[4001,1],[4002,1]]},"4041":{"skill":"smithing","level":15,"qty":1,"inputs":[[4003,1]]},"4042":{"skill":"smithing","level":30,"qty":1,"inputs":[[4003,1],[5,2]]},"4043":{"skill":"smithing","level":60,"qty":1,"inputs":[[4007,1],[5,3]]},"4044":{"skill":"smithing","level":85,"qty":1,"inputs":[[4008,1],[5,4]]},"4060":{"skill":"cooking","level":1,"qty":1,"inputs":[[4020,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":26}},"4061":{"skill":"cooking","level":5,"qty":1,"inputs":[[4021,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":30}},"4062":{"skill":"cooking","level":20,"qty":1,"inputs":[[4022,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":45}},"4063":{"skill":"cooking","level":30,"qty":1,"inputs":[[4023,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":55}},"4064":{"skill":"cooking","level":45,"qty":1,"inputs":[[4024,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":70}},"4065":{"skill":"cooking","level":60,"qty":1,"inputs":[[4025,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":85}},"4066":{"skill":"cooking","level":75,"qty":1,"inputs":[[4026,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":100}},"4067":{"skill":"cooking","level":90,"qty":1,"inputs":[[4027,1]],"burn":{"itemId":70,"chanceAtReq":0.3,"safeAtLevel":115}},"4080":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,2]]},"4081":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,2]]},"4082":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,2]]},"4083":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,2]]},"4084":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,2]]},"4085":{"skill":"fletching","level":1,"qty":1,"inputs":[[4040,1],[4010,1]]},"4086":{"skill":"fletching","level":15,"qty":1,"inputs":[[4041,1],[4011,1]]},"4087":{"skill":"fletching","level":30,"qty":1,"inputs":[[4042,1],[4012,1]]},"4088":{"skill":"fletching","level":60,"qty":1,"inputs":[[4043,1],[4014,1]]},"4089":{"skill":"fletching","level":85,"qty":1,"inputs":[[4044,1],[4015,1]]},"4090":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,2]]},"4091":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,2]]},"4092":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,2]]},"4093":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,2]]},"4094":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,2]]},"4110":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,1]]},"4111":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,1]]},"4112":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,1]]},"4113":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,1]]},"4114":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,1]]},"4115":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,3]]},"4116":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,3]]},"4117":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,3]]},"4118":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,3]]},"4119":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,3]]},"4120":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,2]]},"4121":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,2]]},"4122":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,2]]},"4123":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,2]]},"4124":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,2]]},"4125":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,5]]},"4126":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,5]]},"4127":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,5]]},"4128":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,5]]},"4129":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,5]]},"4130":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,4]]},"4131":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,4]]},"4132":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,4]]},"4133":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,4]]},"4134":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,4]]},"4140":{"skill":"fletching","level":1,"qty":1,"inputs":[[4010,1]]},"4141":{"skill":"fletching","level":15,"qty":1,"inputs":[[4011,1]]},"4142":{"skill":"fletching","level":30,"qty":1,"inputs":[[4012,1]]},"4143":{"skill":"fletching","level":45,"qty":1,"inputs":[[4013,1]]},"4144":{"skill":"fletching","level":60,"qty":1,"inputs":[[4014,1]]},"4145":{"skill":"fletching","level":75,"qty":1,"inputs":[[4015,1]]},"4146":{"skill":"fletching","level":1,"qty":1,"inputs":[[4010,2]]},"4147":{"skill":"fletching","level":15,"qty":1,"inputs":[[4011,2]]},"4148":{"skill":"fletching","level":30,"qty":1,"inputs":[[4012,2]]},"4149":{"skill":"fletching","level":45,"qty":1,"inputs":[[4013,2]]},"4150":{"skill":"fletching","level":60,"qty":1,"inputs":[[4014,2]]},"4151":{"skill":"fletching","level":75,"qty":1,"inputs":[[4015,2]]},"4152":{"skill":"fletching","level":1,"qty":1,"inputs":[[4010,2]]},"4153":{"skill":"fletching","level":15,"qty":1,"inputs":[[4011,2]]},"4154":{"skill":"fletching","level":30,"qty":1,"inputs":[[4012,2]]},"4155":{"skill":"fletching","level":45,"qty":1,"inputs":[[4013,2]]},"4156":{"skill":"fletching","level":60,"qty":1,"inputs":[[4014,2]]},"4157":{"skill":"fletching","level":75,"qty":1,"inputs":[[4015,2]]},"4180":{"skill":"crafting","level":1,"qty":1,"inputs":[[4100,1]]},"4181":{"skill":"crafting","level":20,"qty":1,"inputs":[[4004,1],[4180,1]]},"4182":{"skill":"crafting","level":45,"qty":1,"inputs":[[4006,1],[4180,1]]},"4183":{"skill":"crafting","level":75,"qty":1,"inputs":[[4044,1],[4180,2]]},"4184":{"skill":"crafting","level":30,"qty":1,"inputs":[[4004,1],[4180,1]]},"4185":{"skill":"crafting","level":55,"qty":1,"inputs":[[4006,1],[4180,1]]},"4186":{"skill":"crafting","level":85,"qty":1,"inputs":[[4044,1],[4180,2]]},"4220":{"skill":"herblore","level":1,"qty":1,"inputs":[[4193,1],[4240,1]]},"4221":{"skill":"herblore","level":35,"qty":1,"inputs":[[4194,1],[4243,1]]},"4222":{"skill":"herblore","level":60,"qty":1,"inputs":[[4195,1],[4244,1]]},"4223":{"skill":"herblore","level":80,"qty":1,"inputs":[[4194,1],[4195,1],[4246,1]]},"4224":{"skill":"herblore","level":95,"qty":1,"inputs":[[4195,1],[4249,1]]},"4225":{"skill":"herblore","level":20,"qty":1,"inputs":[[4193,1],[4242,1]]},"4226":{"skill":"herblore","level":50,"qty":1,"inputs":[[4194,1],[4244,1]]},"4227":{"skill":"herblore","level":70,"qty":1,"inputs":[[4195,1],[4245,1]]},"4260":{"skill":"crafting","level":1,"qty":1,"inputs":[[4240,2]]},"4261":{"skill":"crafting","level":1,"qty":1,"inputs":[[4240,5]]},"4262":{"skill":"crafting","level":1,"qty":1,"inputs":[[4240,3]]},"4263":{"skill":"crafting","level":15,"qty":1,"inputs":[[4241,2]]},"4264":{"skill":"crafting","level":15,"qty":1,"inputs":[[4241,5]]},"4265":{"skill":"crafting","level":15,"qty":1,"inputs":[[4241,3]]},"4266":{"skill":"crafting","level":30,"qty":1,"inputs":[[4242,2]]},"4267":{"skill":"crafting","level":30,"qty":1,"inputs":[[4242,5]]},"4268":{"skill":"crafting","level":30,"qty":1,"inputs":[[4242,3]]},"4269":{"skill":"crafting","level":60,"qty":1,"inputs":[[4245,2]]},"4270":{"skill":"crafting","level":60,"qty":1,"inputs":[[4245,5]]},"4271":{"skill":"crafting","level":60,"qty":1,"inputs":[[4245,3]]},"4272":{"skill":"crafting","level":85,"qty":1,"inputs":[[4247,2]]},"4273":{"skill":"crafting","level":85,"qty":1,"inputs":[[4247,5]]},"4274":{"skill":"crafting","level":85,"qty":1,"inputs":[[4247,3]]},"4304":{"skill":"crafting","level":1,"qty":1,"inputs":[[4300,2]]},"4305":{"skill":"crafting","level":1,"qty":1,"inputs":[[4300,5]]},"4306":{"skill":"crafting","level":1,"qty":1,"inputs":[[4300,3]]},"4307":{"skill":"crafting","level":25,"qty":1,"inputs":[[4301,2]]},"4308":{"skill":"crafting","level":25,"qty":1,"inputs":[[4301,5]]},"4309":{"skill":"crafting","level":25,"qty":1,"inputs":[[4301,3]]},"4310":{"skill":"crafting","level":50,"qty":1,"inputs":[[4302,2]]},"4311":{"skill":"crafting","level":50,"qty":1,"inputs":[[4302,5]]},"4312":{"skill":"crafting","level":50,"qty":1,"inputs":[[4302,3]]},"4313":{"skill":"crafting","level":75,"qty":1,"inputs":[[4303,2]]},"4314":{"skill":"crafting","level":75,"qty":1,"inputs":[[4303,5]]},"4315":{"skill":"crafting","level":75,"qty":1,"inputs":[[4303,3]]},"4323":{"skill":"crafting","level":5,"qty":1,"inputs":[[4240,4]]},"4324":{"skill":"crafting","level":25,"qty":1,"inputs":[[4241,2],[202,1]]},"4325":{"skill":"crafting","level":45,"qty":1,"inputs":[[4242,2],[203,1]]},"4326":{"skill":"crafting","level":65,"qty":1,"inputs":[[4243,2],[204,1]]},"4327":{"skill":"crafting","level":85,"qty":1,"inputs":[[4247,2],[206,1]]},"4329":{"skill":"fletching","level":1,"qty":1,"inputs":[[4240,2],[4010,1]]},"4330":{"skill":"fletching","level":15,"qty":1,"inputs":[[4241,2],[4011,1]]},"4331":{"skill":"fletching","level":30,"qty":1,"inputs":[[4242,2],[4012,1]]},"4332":{"skill":"fletching","level":60,"qty":1,"inputs":[[4245,2],[4013,1]]},"4333":{"skill":"fletching","level":85,"qty":1,"inputs":[[4247,2],[4014,1]]},"4334":{"skill":"crafting","level":1,"qty":1,"inputs":[[4300,3]]},"4335":{"skill":"crafting","level":25,"qty":1,"inputs":[[4301,3],[4241,1]]},"4336":{"skill":"crafting","level":50,"qty":1,"inputs":[[4302,3],[4244,1]]},"4337":{"skill":"crafting","level":75,"qty":1,"inputs":[[4303,3],[4246,2]]},"4338":{"skill":"crafting","level":95,"qty":1,"inputs":[[4248,2]]},"4339":{"skill":"crafting","level":95,"qty":1,"inputs":[[4248,5]]},"4340":{"skill":"crafting","level":95,"qty":1,"inputs":[[4248,3]]},"4344":{"skill":"crafting","level":90,"qty":1,"inputs":[[4303,2],[4250,1]]},"4345":{"skill":"crafting","level":90,"qty":1,"inputs":[[4303,5],[4250,3]]},"4346":{"skill":"crafting","level":90,"qty":1,"inputs":[[4303,3],[4250,2]]},"4347":{"skill":"fletching","level":95,"qty":1,"inputs":[[4248,2],[4015,1]]},"4349":{"skill":"crafting","level":90,"qty":1,"inputs":[[4303,3],[4250,2]]},"4357":{"skill":"crafting","level":95,"qty":1,"inputs":[[355,1],[4180,2]]},"4358":{"skill":"crafting","level":95,"qty":1,"inputs":[[356,1],[4180,2]]},"4360":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,1]]},"4361":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,1]]},"4362":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,1]]},"4363":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,1]]},"4364":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,1]]},"4365":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,2]]},"4366":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,2]]},"4367":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,2]]},"4368":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,2]]},"4369":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,2]]},"4370":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,1]]},"4371":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,1]]},"4372":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,1]]},"4373":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,1]]},"4374":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,1]]},"4375":{"skill":"crafting","level":1,"qty":1,"inputs":[[4040,1]]},"4376":{"skill":"crafting","level":15,"qty":1,"inputs":[[4041,1]]},"4377":{"skill":"crafting","level":30,"qty":1,"inputs":[[4042,1]]},"4378":{"skill":"crafting","level":60,"qty":1,"inputs":[[4043,1]]},"4379":{"skill":"crafting","level":85,"qty":1,"inputs":[[4044,1]]},"4380":{"skill":"crafting","level":1,"qty":1,"inputs":[[4040,2]]},"4381":{"skill":"crafting","level":15,"qty":1,"inputs":[[4041,2]]},"4382":{"skill":"crafting","level":30,"qty":1,"inputs":[[4042,2]]},"4383":{"skill":"crafting","level":60,"qty":1,"inputs":[[4043,2]]},"4384":{"skill":"crafting","level":85,"qty":1,"inputs":[[4044,2]]},"4385":{"skill":"fletching","level":1,"qty":1,"inputs":[[4040,1],[4010,2]]},"4386":{"skill":"fletching","level":15,"qty":1,"inputs":[[4041,1],[4011,2]]},"4387":{"skill":"fletching","level":30,"qty":1,"inputs":[[4042,1],[4012,2]]},"4388":{"skill":"fletching","level":60,"qty":1,"inputs":[[4043,1],[4014,2]]},"4389":{"skill":"fletching","level":85,"qty":1,"inputs":[[4044,1],[4015,2]]},"4390":{"skill":"smithing","level":1,"qty":1,"inputs":[[4040,2]]},"4391":{"skill":"smithing","level":15,"qty":1,"inputs":[[4041,2]]},"4392":{"skill":"smithing","level":30,"qty":1,"inputs":[[4042,2]]},"4393":{"skill":"smithing","level":60,"qty":1,"inputs":[[4043,2]]},"4394":{"skill":"smithing","level":85,"qty":1,"inputs":[[4044,2]]},"4701":{"skill":"crafting","level":20,"qty":1,"inputs":[[4007,25],[700,1]]},"4703":{"skill":"crafting","level":55,"qty":1,"inputs":[[4302,25],[700,1]]},"4704":{"skill":"crafting","level":70,"qty":1,"inputs":[[4100,5],[4040,10],[700,2]]},"4705":{"skill":"crafting","level":85,"qty":1,"inputs":[[4251,3],[4008,10],[700,3]]},"4770":{"skill":"crafting","level":1,"qty":1,"inputs":[[4040,2],[4180,1]]},"4771":{"skill":"crafting","level":15,"qty":1,"inputs":[[4041,2],[4180,1]]},"4772":{"skill":"crafting","level":30,"qty":1,"inputs":[[4042,2],[4180,1]]},"4773":{"skill":"crafting","level":60,"qty":1,"inputs":[[4043,2],[4180,1]]},"4774":{"skill":"crafting","level":85,"qty":1,"inputs":[[4044,2],[4180,1]]},"4909":{"skill":"alchemy","level":90,"qty":1,"inputs":[[4992,1],[764,4000]]},"4962":{"skill":"smithing","level":30,"qty":10,"inputs":[[4042,3]]},"4963":{"skill":"smithing","level":60,"qty":10,"inputs":[[4043,3]]},"4964":{"skill":"smithing","level":85,"qty":10,"inputs":[[4044,3]]},"4965":{"skill":"fletching","level":45,"qty":10,"inputs":[[4013,6],[4245,3]]},"4966":{"skill":"fletching","level":60,"qty":10,"inputs":[[4014,6],[4248,3]]},"4967":{"skill":"fletching","level":75,"qty":10,"inputs":[[4015,6],[4251,3]]},"4968":{"skill":"crafting","level":40,"qty":10,"inputs":[[4100,3],[4243,6]]},"4969":{"skill":"crafting","level":60,"qty":10,"inputs":[[4100,3],[4249,6]]},"4970":{"skill":"crafting","level":80,"qty":10,"inputs":[[4100,3],[4250,6]]}},"dissolve":{"1":{"level":1,"house":0.8,"boss":0.8,"enhance":0.8},"2":{"level":1,"house":0.8,"boss":0.8,"enhance":0.8},"3":{"level":15,"house":1.6,"boss":1.6,"enhance":1.6},"4":{"level":30,"house":2.4,"boss":2.4,"enhance":2.4},"5":{"level":40,"house":3.2,"boss":3.2,"enhance":3.2},"6":{"level":55,"house":4,"boss":4,"enhance":4},"7":{"level":65,"house":4.8,"boss":4.8,"enhance":4.8},"8":{"level":85,"house":5.6,"boss":5.6,"enhance":5.6},"10":{"level":1,"house":0.8,"boss":0.8,"enhance":0.8},"11":{"level":15,"house":1.6,"boss":1.6,"enhance":1.6},"12":{"level":30,"house":2.4,"boss":2.4,"enhance":2.4},"13":{"level":45,"house":3.2,"boss":3.2,"enhance":3.2},"14":{"level":60,"house":4,"boss":4,"enhance":4},"15":{"level":75,"house":4.8,"boss":4.8,"enhance":4.8},"20":{"level":1,"house":0.8,"boss":0.8,"enhance":0.8},"21":{"level":5,"house":1.6,"boss":1.6,"enhance":1.6},"22":{"level":20,"house":2.4,"boss":2.4,"enhance":2.4},"23":{"level":30,"house":3.2,"boss":3.2,"enhance":3.2},"24":{"level":45,"house":4,"boss":4,"enhance":4},"25":{"level":60,"house":4.8,"boss":4.8,"enhance":4.8},"26":{"level":75,"house":5.6,"boss":5.6,"enhance":5.6},"27":{"level":90,"house":6.4,"boss":6.4,"enhance":6.4},"40":{"level":1,"house":2.4,"boss":2.4,"enhance":2.4},"41":{"level":15,"house":2.4,"boss":2.4,"enhance":2.4},"42":{"level":30,"house":12.8,"boss":12.8,"enhance":12.8},"43":{"level":60,"house":22.4,"boss":22.4,"enhance":22.4},"44":{"level":85,"house":28.8,"boss":28.8,"enhance":28.8},"61":{"level":5,"house":2.4,"boss":2.4,"enhance":2.4},"62":{"level":20,"house":3.2,"boss":3.2,"enhance":3.2},"63":{"level":30,"house":4.8,"boss":4.8,"enhance":4.8},"64":{"level":45,"house":6.4,"boss":6.4,"enhance":6.4},"65":{"level":60,"house":7.2,"boss":7.2,"enhance":7.2},"66":{"level":75,"house":8.8,"boss":8.8,"enhance":8.8},"67":{"level":90,"house":9.6,"boss":9.6,"enhance":9.6},"81":{"level":15,"house":6.4,"enhance":6.4},"82":{"level":30,"house":35.2,"enhance":35.2},"83":{"level":60,"house":63.2,"enhance":63.2},"84":{"level":85,"house":80.8,"enhance":80.8},"86":{"level":15,"house":6.4,"enhance":6.4},"87":{"level":30,"house":22.4,"enhance":22.4},"88":{"level":60,"house":40,"enhance":40},"89":{"level":85,"house":50.4,"enhance":50.4},"91":{"level":15,"house":6.4,"enhance":6.4},"92":{"level":30,"house":35.2,"enhance":35.2},"93":{"level":60,"house":63.2,"enhance":63.2},"94":{"level":85,"house":80.8,"enhance":80.8},"100":{"level":50,"house":1.6,"enhance":1.6},"110":{"level":1,"house":3.2,"enhance":3.2},"111":{"level":15,"house":3.2,"enhance":3.2},"112":{"level":30,"house":17.6,"enhance":17.6},"113":{"level":60,"house":31.2,"enhance":31.2},"114":{"level":85,"house":40,"enhance":40},"115":{"level":1,"house":10.4,"enhance":10.4},"116":{"level":15,"house":10.4,"enhance":10.4},"117":{"level":30,"house":52.8,"enhance":52.8},"118":{"level":60,"house":94.4,"enhance":94.4},"119":{"level":85,"house":120.8,"enhance":120.8},"120":{"level":1,"house":6.4,"enhance":6.4},"121":{"level":15,"house":6.4,"enhance":6.4},"122":{"level":30,"house":35.2,"enhance":35.2},"123":{"level":60,"house":63.2,"enhance":63.2},"124":{"level":85,"house":80.8,"enhance":80.8},"125":{"level":1,"house":17.6,"enhance":17.6},"126":{"level":15,"house":17.6,"enhance":17.6},"127":{"level":30,"house":88,"enhance":88},"128":{"level":60,"house":158.4,"enhance":158.4},"129":{"level":85,"house":202.4,"enhance":202.4},"130":{"level":1,"house":13.6,"enhance":13.6},"131":{"level":15,"house":13.6,"enhance":13.6},"132":{"level":30,"house":70.4,"enhance":70.4},"133":{"level":60,"house":126.4,"enhance":126.4},"134":{"level":85,"house":161.6,"enhance":161.6},"140":{"level":1,"house":0.8,"boss":0.8,"enhance":0.8},"141":{"level":15,"house":2.4,"boss":2.4,"enhance":2.4},"142":{"level":30,"house":3.2,"boss":3.2,"enhance":3.2},"143":{"level":45,"house":4.8,"boss":4.8,"enhance":4.8},"144":{"level":60,"house":6.4,"boss":6.4,"enhance":6.4},"145":{"level":75,"house":7.2,"boss":7.2,"enhance":7.2},"146":{"level":1,"house":2.4,"boss":2.4,"enhance":2.4},"147":{"level":15,"house":4.8,"boss":4.8,"enhance":4.8},"148":{"level":30,"house":7.2,"boss":7.2,"enhance":7.2},"149":{"level":45,"house":9.6,"boss":9.6,"enhance":9.6},"150":{"level":60,"house":12.8,"boss":12.8,"enhance":12.8},"151":{"level":75,"house":15.2,"boss":15.2,"enhance":15.2},"152":{"level":1,"house":2.4,"boss":2.4,"enhance":2.4},"153":{"level":15,"house":4.8,"boss":4.8,"enhance":4.8},"154":{"level":30,"house":7.2,"boss":7.2,"enhance":7.2},"155":{"level":45,"house":9.6,"boss":9.6,"enhance":9.6},"156":{"level":60,"house":12.8,"boss":12.8,"enhance":12.8},"157":{"level":75,"house":15.2,"boss":15.2,"enhance":15.2},"163":{"level":45,"house":6,"enhance":6},"164":{"level":60,"house":7,"enhance":7},"165":{"level":75,"house":9,"enhance":9},"170":{"level":1,"house":1,"boss":1,"enhance":1},"171":{"level":15,"house":3,"boss":3,"enhance":3},"172":{"level":30,"house":4,"boss":4,"enhance":4},"173":{"level":45,"house":6,"boss":6,"enhance":6},"174":{"level":60,"house":7,"boss":7,"enhance":7},"175":{"level":75,"house":9,"boss":9,"enhance":9},"180":{"level":1,"house":2.4,"enhance":2.4},"181":{"level":20,"house":8.8,"enhance":8.8},"182":{"level":45,"house":12,"enhance":12},"183":{"level":75,"house":47.2,"enhance":47.2},"184":{"level":30,"house":8.8,"enhance":8.8},"185":{"level":55,"house":12,"enhance":12},"186":{"level":85,"house":47.2,"enhance":47.2},"191":{"level":25,"house":5,"enhance":5},"192":{"level":65,"house":8,"enhance":8},"193":{"level":10,"house":2,"boss":2,"enhance":2},"194":{"level":35,"house":5,"boss":5,"enhance":5},"195":{"level":65,"house":8,"boss":8,"enhance":8},"220":{"level":1,"house":3.2,"boss":3.2,"enhance":3.2},"221":{"level":35,"house":11.2,"boss":11.2,"enhance":11.2},"222":{"level":60,"house":16,"boss":16,"enhance":16},"223":{"level":80,"house":25.6,"boss":25.6,"enhance":25.6},"224":{"level":95,"house":22.4,"boss":22.4,"enhance":22.4},"225":{"level":20,"house":6.4,"boss":6.4,"enhance":6.4},"226":{"level":50,"house":12.8,"boss":12.8,"enhance":12.8},"227":{"level":70,"house":17.6,"boss":17.6,"enhance":17.6},"300":{"level":1,"house":0.7,"boss":0.7,"enhance":0.7},"301":{"level":25,"house":2.1,"boss":2.1,"enhance":2.1},"302":{"level":50,"house":3.5,"boss":3.5,"enhance":3.5},"303":{"level":75,"house":4.9,"boss":4.9,"enhance":4.9},"304":{"level":1,"house":2.4,"boss":2.4,"enhance":2.4},"305":{"level":1,"house":6.4,"boss":6.4,"enhance":6.4},"306":{"level":1,"house":3.2,"boss":3.2,"enhance":3.2},"307":{"level":25,"house":7.2,"boss":7.2,"enhance":7.2},"308":{"level":25,"house":19.2,"boss":19.2,"enhance":19.2},"309":{"level":25,"house":11.2,"boss":11.2,"enhance":11.2},"310":{"level":50,"house":12.8,"boss":12.8,"enhance":12.8},"311":{"level":50,"house":32,"boss":32,"enhance":32},"312":{"level":50,"house":19.2,"boss":19.2,"enhance":19.2},"313":{"level":75,"house":17.6,"boss":17.6,"enhance":17.6},"314":{"level":75,"house":44.8,"boss":44.8,"enhance":44.8},"315":{"level":75,"house":26.4,"boss":26.4,"enhance":26.4},"329":{"level":1,"house":3.2,"enhance":3.2},"330":{"level":15,"house":7.2,"enhance":7.2},"331":{"level":30,"house":11.2,"enhance":11.2},"332":{"level":60,"house":20,"enhance":20},"333":{"level":85,"house":26.4,"enhance":26.4},"334":{"level":1,"house":3.2,"boss":3.2,"enhance":3.2},"335":{"level":25,"house":13.6,"boss":13.6,"enhance":13.6},"336":{"level":50,"house":25.6,"boss":25.6,"enhance":25.6},"337":{"level":75,"house":44.8,"boss":44.8,"enhance":44.8},"344":{"level":90,"house":32,"boss":32,"enhance":32},"345":{"level":90,"house":86.4,"boss":86.4,"enhance":86.4},"346":{"level":90,"house":54.4,"boss":54.4,"enhance":54.4},"347":{"level":95,"house":30.4,"enhance":30.4},"348":{"level":99,"house":45.6,"enhance":45.6},"349":{"level":90,"house":54.4,"boss":54.4,"enhance":54.4},"350":{"level":99,"house":97.6,"enhance":97.6},"351":{"level":99,"house":189.6,"enhance":189.6},"352":{"level":99,"house":117.6,"enhance":117.6},"353":{"level":99,"house":308,"enhance":308},"354":{"level":99,"house":236,"enhance":236},"360":{"level":1,"house":3.2,"enhance":3.2},"361":{"level":15,"house":3.2,"enhance":3.2},"362":{"level":30,"house":17.6,"enhance":17.6},"363":{"level":60,"house":31.2,"enhance":31.2},"364":{"level":85,"house":40,"enhance":40},"365":{"level":1,"house":6.4,"enhance":6.4},"366":{"level":15,"house":6.4,"enhance":6.4},"367":{"level":30,"house":35.2,"enhance":35.2},"368":{"level":60,"house":63.2,"enhance":63.2},"369":{"level":85,"house":80.8,"enhance":80.8},"370":{"level":1,"house":3.2,"enhance":3.2},"371":{"level":15,"house":3.2,"enhance":3.2},"372":{"level":30,"house":17.6,"enhance":17.6},"373":{"level":60,"house":31.2,"enhance":31.2},"374":{"level":85,"house":40,"enhance":40},"375":{"level":1,"house":3.2,"enhance":3.2},"376":{"level":15,"house":3.2,"enhance":3.2},"377":{"level":30,"house":17.6,"enhance":17.6},"378":{"level":60,"house":31.2,"enhance":31.2},"379":{"level":85,"house":40,"enhance":40},"380":{"level":1,"house":6.4,"enhance":6.4},"381":{"level":15,"house":6.4,"enhance":6.4},"382":{"level":30,"house":35.2,"enhance":35.2},"383":{"level":60,"house":63.2,"enhance":63.2},"384":{"level":85,"house":80.8,"enhance":80.8},"385":{"level":1,"house":6.4,"enhance":6.4},"386":{"level":15,"house":10.4,"enhance":10.4},"387":{"level":30,"house":28,"enhance":28},"388":{"level":60,"house":48.8,"enhance":48.8},"389":{"level":85,"house":61.6,"enhance":61.6},"390":{"level":1,"house":6.4,"enhance":6.4},"391":{"level":15,"house":6.4,"enhance":6.4},"392":{"level":30,"house":35.2,"enhance":35.2},"393":{"level":60,"house":63.2,"enhance":63.2},"394":{"level":85,"house":80.8,"enhance":80.8},"395":{"level":99,"house":169.6,"enhance":169.6},"572":{"level":105,"house":57.6,"enhance":57.6},"573":{"level":105,"house":45.6,"enhance":45.6},"575":{"level":105,"house":92,"enhance":92},"576":{"level":105,"house":45.6,"enhance":45.6},"629":{"level":95,"house":31.2,"enhance":31.2},"630":{"level":95,"house":41.6,"enhance":41.6},"631":{"level":95,"house":59.2,"enhance":59.2},"632":{"level":99,"house":63.2,"enhance":63.2},"633":{"level":99,"house":177.6,"enhance":177.6},"634":{"level":99,"house":114.4,"enhance":114.4},"635":{"level":99,"house":114.4,"enhance":114.4},"698":{"level":105,"house":92,"enhance":92},"699":{"level":105,"house":92,"enhance":92},"711":{"level":105,"house":69.6,"enhance":69.6},"712":{"level":105,"house":92,"enhance":92},"718":{"level":105,"house":28,"enhance":28},"719":{"level":105,"house":45.6,"enhance":45.6},"770":{"level":1,"house":10.4,"enhance":10.4},"771":{"level":15,"house":10.4,"enhance":10.4},"772":{"level":30,"house":38.4,"enhance":38.4},"773":{"level":60,"house":66.4,"enhance":66.4},"774":{"level":85,"house":84,"enhance":84},"838":{"level":100,"house":63.2,"enhance":63.2},"839":{"level":105,"house":72,"enhance":72},"840":{"level":110,"house":72,"enhance":72},"841":{"level":100,"house":129.6,"enhance":129.6},"842":{"level":105,"house":129.6,"enhance":129.6},"843":{"level":110,"house":129.6,"enhance":129.6},"850":{"level":100,"house":8,"enhance":8},"851":{"level":100,"house":140.8,"enhance":140.8},"853":{"level":100,"house":117.6,"enhance":117.6},"854":{"level":100,"house":308,"enhance":308},"855":{"level":100,"house":236,"enhance":236},"856":{"level":100,"house":97.6,"enhance":97.6},"857":{"level":100,"house":169.6,"enhance":169.6},"858":{"level":100,"house":41.6,"enhance":41.6},"859":{"level":100,"house":105.6,"enhance":105.6},"860":{"level":100,"house":63.2,"enhance":63.2},"861":{"level":100,"house":36,"enhance":36},"862":{"level":100,"house":48,"enhance":48},"863":{"level":100,"house":72,"enhance":72},"864":{"level":100,"house":201.6,"enhance":201.6},"865":{"level":100,"house":129.6,"enhance":129.6},"866":{"level":100,"house":68,"enhance":68},"867":{"level":105,"house":117.6,"enhance":117.6},"868":{"level":105,"house":308,"enhance":308},"869":{"level":105,"house":236,"enhance":236},"870":{"level":105,"house":97.6,"enhance":97.6},"871":{"level":105,"house":169.6,"enhance":169.6},"872":{"level":105,"house":48,"enhance":48},"873":{"level":105,"house":120,"enhance":120},"874":{"level":105,"house":72,"enhance":72},"875":{"level":105,"house":36,"enhance":36},"876":{"level":105,"house":48,"enhance":48},"877":{"level":105,"house":72,"enhance":72},"878":{"level":105,"house":201.6,"enhance":201.6},"879":{"level":105,"house":129.6,"enhance":129.6},"880":{"level":105,"house":68,"enhance":68},"881":{"level":110,"house":117.6,"enhance":117.6},"882":{"level":110,"house":308,"enhance":308},"883":{"level":110,"house":236,"enhance":236},"884":{"level":110,"house":97.6,"enhance":97.6},"885":{"level":110,"house":169.6,"enhance":169.6},"886":{"level":110,"house":48,"enhance":48},"887":{"level":110,"house":120,"enhance":120},"888":{"level":110,"house":72,"enhance":72},"889":{"level":110,"house":36,"enhance":36},"890":{"level":110,"house":48,"enhance":48},"891":{"level":110,"house":72,"enhance":72},"892":{"level":110,"house":201.6,"enhance":201.6},"893":{"level":110,"house":129.6,"enhance":129.6},"894":{"level":110,"house":68,"enhance":68},"895":{"level":105,"house":12,"enhance":12},"896":{"level":105,"house":140.8,"enhance":140.8},"898":{"level":110,"house":20,"enhance":20},"899":{"level":110,"house":153.6,"enhance":153.6},"915":{"level":100,"house":35.2,"enhance":35.2},"916":{"level":105,"house":35.2,"enhance":35.2},"917":{"level":110,"house":38.4,"enhance":38.4},"962":{"level":30,"house":4.8,"enhance":4.8},"963":{"level":60,"house":8.8,"enhance":8.8},"964":{"level":85,"house":12,"enhance":12},"965":{"level":45,"house":4.8,"enhance":4.8},"966":{"level":60,"house":7.2,"enhance":7.2},"967":{"level":75,"house":8.8,"enhance":8.8},"968":{"level":40,"house":2.4,"enhance":2.4},"969":{"level":60,"house":7.2,"enhance":7.2},"970":{"level":80,"house":8,"enhance":8},"974":{"level":100,"house":189.6,"enhance":189.6},"975":{"level":105,"house":189.6,"enhance":189.6},"976":{"level":110,"house":189.6,"enhance":189.6},"1001":{"level":1,"house":1.6,"boss":1.6,"enhance":1.6},"1002":{"level":1,"house":1.6,"boss":1.6,"enhance":1.6},"1003":{"level":15,"house":3.2,"boss":3.2,"enhance":3.2},"1004":{"level":30,"house":4.8,"boss":4.8,"enhance":4.8},"1005":{"level":40,"house":6.4,"boss":6.4,"enhance":6.4},"1006":{"level":55,"house":8,"boss":8,"enhance":8},"1007":{"level":65,"house":9.6,"boss":9.6,"enhance":9.6},"1008":{"level":85,"house":11.2,"boss":11.2,"enhance":11.2},"1010":{"level":1,"house":1.6,"boss":1.6,"enhance":1.6},"1011":{"level":15,"house":3.2,"boss":3.2,"enhance":3.2},"1012":{"level":30,"house":4.8,"boss":4.8,"enhance":4.8},"1013":{"level":45,"house":6.4,"boss":6.4,"enhance":6.4},"1014":{"level":60,"house":8,"boss":8,"enhance":8},"1015":{"level":75,"house":9.6,"boss":9.6,"enhance":9.6},"1020":{"level":1,"house":1.6,"boss":1.6,"enhance":1.6},"1021":{"level":5,"house":3.2,"boss":3.2,"enhance":3.2},"1022":{"level":20,"house":4.8,"boss":4.8,"enhance":4.8},"1023":{"level":30,"house":6.4,"boss":6.4,"enhance":6.4},"1024":{"level":45,"house":8,"boss":8,"enhance":8},"1025":{"level":60,"house":9.6,"boss":9.6,"enhance":9.6},"1026":{"level":75,"house":11.2,"boss":11.2,"enhance":11.2},"1027":{"level":90,"house":12.8,"boss":12.8,"enhance":12.8},"1040":{"level":1,"house":4.8,"boss":4.8,"enhance":4.8},"1041":{"level":15,"house":4.8,"boss":4.8,"enhance":4.8},"1042":{"level":30,"house":25.6,"boss":25.6,"enhance":25.6},"1043":{"level":60,"house":45.6,"boss":45.6,"enhance":45.6},"1044":{"level":85,"house":58.4,"boss":58.4,"enhance":58.4},"1061":{"level":5,"house":4.8,"boss":4.8,"enhance":4.8},"1062":{"level":20,"house":7.2,"boss":7.2,"enhance":7.2},"1063":{"level":30,"house":9.6,"boss":9.6,"enhance":9.6},"1064":{"level":45,"house":12.8,"boss":12.8,"enhance":12.8},"1065":{"level":60,"house":15.2,"boss":15.2,"enhance":15.2},"1066":{"level":75,"house":17.6,"boss":17.6,"enhance":17.6},"1067":{"level":90,"house":20,"boss":20,"enhance":20},"1081":{"level":15,"house":13.6,"enhance":13.6},"1082":{"level":30,"house":70.4,"enhance":70.4},"1083":{"level":60,"house":126.4,"enhance":126.4},"1084":{"level":85,"house":161.6,"enhance":161.6},"1086":{"level":15,"house":13.6,"enhance":13.6},"1087":{"level":30,"house":45.6,"enhance":45.6},"1088":{"level":60,"house":80.8,"enhance":80.8},"1089":{"level":85,"house":101.6,"enhance":101.6},"1091":{"level":15,"house":13.6,"enhance":13.6},"1092":{"level":30,"house":70.4,"enhance":70.4},"1093":{"level":60,"house":126.4,"enhance":126.4},"1094":{"level":85,"house":161.6,"enhance":161.6},"1100":{"level":50,"house":3.2,"enhance":3.2},"1110":{"level":1,"house":6.4,"enhance":6.4},"1111":{"level":15,"house":6.4,"enhance":6.4},"1112":{"level":30,"house":35.2,"enhance":35.2},"1113":{"level":60,"house":63.2,"enhance":63.2},"1114":{"level":85,"house":80.8,"enhance":80.8},"1115":{"level":1,"house":20.8,"enhance":20.8},"1116":{"level":15,"house":20.8,"enhance":20.8},"1117":{"level":30,"house":105.6,"enhance":105.6},"1118":{"level":60,"house":189.6,"enhance":189.6},"1119":{"level":85,"house":242.4,"enhance":242.4},"1120":{"level":1,"house":13.6,"enhance":13.6},"1121":{"level":15,"house":13.6,"enhance":13.6},"1122":{"level":30,"house":70.4,"enhance":70.4},"1123":{"level":60,"house":126.4,"enhance":126.4},"1124":{"level":85,"house":161.6,"enhance":161.6},"1125":{"level":1,"house":35.2,"enhance":35.2},"1126":{"level":15,"house":35.2,"enhance":35.2},"1127":{"level":30,"house":176,"enhance":176},"1128":{"level":60,"house":316.8,"enhance":316.8},"1129":{"level":85,"house":404.8,"enhance":404.8},"1130":{"level":1,"house":28,"enhance":28},"1131":{"level":15,"house":28,"enhance":28},"1132":{"level":30,"house":140.8,"enhance":140.8},"1133":{"level":60,"house":252.8,"enhance":252.8},"1134":{"level":85,"house":323.2,"enhance":323.2},"1140":{"level":1,"house":2.4,"boss":2.4,"enhance":2.4},"1141":{"level":15,"house":4.8,"boss":4.8,"enhance":4.8},"1142":{"level":30,"house":7.2,"boss":7.2,"enhance":7.2},"1143":{"level":45,"house":9.6,"boss":9.6,"enhance":9.6},"1144":{"level":60,"house":12.8,"boss":12.8,"enhance":12.8},"1145":{"level":75,"house":15.2,"boss":15.2,"enhance":15.2},"1146":{"level":1,"house":4.8,"boss":4.8,"enhance":4.8},"1147":{"level":15,"house":9.6,"boss":9.6,"enhance":9.6},"1148":{"level":30,"house":15.2,"boss":15.2,"enhance":15.2},"1149":{"level":45,"house":20,"boss":20,"enhance":20},"1150":{"level":60,"house":25.6,"boss":25.6,"enhance":25.6},"1151":{"level":75,"house":30.4,"boss":30.4,"enhance":30.4},"1152":{"level":1,"house":4.8,"boss":4.8,"enhance":4.8},"1153":{"level":15,"house":9.6,"boss":9.6,"enhance":9.6},"1154":{"level":30,"house":15.2,"boss":15.2,"enhance":15.2},"1155":{"level":45,"house":20,"boss":20,"enhance":20},"1156":{"level":60,"house":25.6,"boss":25.6,"enhance":25.6},"1157":{"level":75,"house":30.4,"boss":30.4,"enhance":30.4},"1163":{"level":45,"house":12,"enhance":12},"1164":{"level":60,"house":14,"enhance":14},"1165":{"level":75,"house":18,"enhance":18},"1170":{"level":1,"house":2,"boss":2,"enhance":2},"1171":{"level":15,"house":6,"boss":6,"enhance":6},"1172":{"level":30,"house":8,"boss":8,"enhance":8},"1173":{"level":45,"house":12,"boss":12,"enhance":12},"1174":{"level":60,"house":14,"boss":14,"enhance":14},"1175":{"level":75,"house":18,"boss":18,"enhance":18},"1180":{"level":1,"house":4.8,"enhance":4.8},"1181":{"level":20,"house":17.6,"enhance":17.6},"1182":{"level":45,"house":24,"enhance":24},"1183":{"level":75,"house":94.4,"enhance":94.4},"1184":{"level":30,"house":17.6,"enhance":17.6},"1185":{"level":55,"house":24,"enhance":24},"1186":{"level":85,"house":94.4,"enhance":94.4},"1191":{"level":25,"house":10,"enhance":10},"1192":{"level":65,"house":16,"enhance":16},"1193":{"level":10,"house":4,"boss":4,"enhance":4},"1194":{"level":35,"house":10,"boss":10,"enhance":10},"1195":{"level":65,"house":16,"boss":16,"enhance":16},"1220":{"level":1,"house":7.2,"boss":7.2,"enhance":7.2},"1221":{"level":35,"house":22.4,"boss":22.4,"enhance":22.4},"1222":{"level":60,"house":32.8,"boss":32.8,"enhance":32.8},"1223":{"level":80,"house":51.2,"boss":51.2,"enhance":51.2},"1224":{"level":95,"house":45.6,"boss":45.6,"enhance":45.6},"1225":{"level":20,"house":12.8,"boss":12.8,"enhance":12.8},"1226":{"level":50,"house":25.6,"boss":25.6,"enhance":25.6},"1227":{"level":70,"house":35.2,"boss":35.2,"enhance":35.2},"1300":{"level":1,"house":1.4,"boss":1.4,"enhance":1.4},"1301":{"level":25,"house":4.2,"boss":4.2,"enhance":4.2},"1302":{"level":50,"house":7,"boss":7,"enhance":7},"1303":{"level":75,"house":9.8,"boss":9.8,"enhance":9.8},"1304":{"level":1,"house":4.8,"boss":4.8,"enhance":4.8},"1305":{"level":1,"house":12.8,"boss":12.8,"enhance":12.8},"1306":{"level":1,"house":7.2,"boss":7.2,"enhance":7.2},"1307":{"level":25,"house":15.2,"boss":15.2,"enhance":15.2},"1308":{"level":25,"house":38.4,"boss":38.4,"enhance":38.4},"1309":{"level":25,"house":22.4,"boss":22.4,"enhance":22.4},"1310":{"level":50,"house":25.6,"boss":25.6,"enhance":25.6},"1311":{"level":50,"house":64,"boss":64,"enhance":64},"1312":{"level":50,"house":38.4,"boss":38.4,"enhance":38.4},"1313":{"level":75,"house":35.2,"boss":35.2,"enhance":35.2},"1314":{"level":75,"house":89.6,"boss":89.6,"enhance":89.6},"1315":{"level":75,"house":53.6,"boss":53.6,"enhance":53.6},"1329":{"level":1,"house":7.2,"enhance":7.2},"1330":{"level":15,"house":15.2,"enhance":15.2},"1331":{"level":30,"house":22.4,"enhance":22.4},"1332":{"level":60,"house":40.8,"enhance":40.8},"1333":{"level":85,"house":53.6,"enhance":53.6},"1334":{"level":1,"house":7.2,"boss":7.2,"enhance":7.2},"1335":{"level":25,"house":28,"boss":28,"enhance":28},"1336":{"level":50,"house":51.2,"boss":51.2,"enhance":51.2},"1337":{"level":75,"house":89.6,"boss":89.6,"enhance":89.6},"1344":{"level":90,"house":64,"boss":64,"enhance":64},"1345":{"level":90,"house":173.6,"boss":173.6,"enhance":173.6},"1346":{"level":90,"house":109.6,"boss":109.6,"enhance":109.6},"1347":{"level":95,"house":60.8,"enhance":60.8},"1348":{"level":99,"house":92,"enhance":92},"1349":{"level":90,"house":109.6,"boss":109.6,"enhance":109.6},"1350":{"level":99,"house":196,"enhance":196},"1351":{"level":99,"house":380,"enhance":380},"1352":{"level":99,"house":236,"enhance":236},"1353":{"level":99,"house":616,"enhance":616},"1354":{"level":99,"house":472,"enhance":472},"1360":{"level":1,"house":6.4,"enhance":6.4},"1361":{"level":15,"house":6.4,"enhance":6.4},"1362":{"level":30,"house":35.2,"enhance":35.2},"1363":{"level":60,"house":63.2,"enhance":63.2},"1364":{"level":85,"house":80.8,"enhance":80.8},"1365":{"level":1,"house":13.6,"enhance":13.6},"1366":{"level":15,"house":13.6,"enhance":13.6},"1367":{"level":30,"house":70.4,"enhance":70.4},"1368":{"level":60,"house":126.4,"enhance":126.4},"1369":{"level":85,"house":161.6,"enhance":161.6},"1370":{"level":1,"house":6.4,"enhance":6.4},"1371":{"level":15,"house":6.4,"enhance":6.4},"1372":{"level":30,"house":35.2,"enhance":35.2},"1373":{"level":60,"house":63.2,"enhance":63.2},"1374":{"level":85,"house":80.8,"enhance":80.8},"1375":{"level":1,"house":6.4,"enhance":6.4},"1376":{"level":15,"house":6.4,"enhance":6.4},"1377":{"level":30,"house":35.2,"enhance":35.2},"1378":{"level":60,"house":63.2,"enhance":63.2},"1379":{"level":85,"house":80.8,"enhance":80.8},"1380":{"level":1,"house":13.6,"enhance":13.6},"1381":{"level":15,"house":13.6,"enhance":13.6},"1382":{"level":30,"house":70.4,"enhance":70.4},"1383":{"level":60,"house":126.4,"enhance":126.4},"1384":{"level":85,"house":161.6,"enhance":161.6},"1385":{"level":1,"house":13.6,"enhance":13.6},"1386":{"level":15,"house":20.8,"enhance":20.8},"1387":{"level":30,"house":56,"enhance":56},"1388":{"level":60,"house":98.4,"enhance":98.4},"1389":{"level":85,"house":123.2,"enhance":123.2},"1390":{"level":1,"house":13.6,"enhance":13.6},"1391":{"level":15,"house":13.6,"enhance":13.6},"1392":{"level":30,"house":70.4,"enhance":70.4},"1393":{"level":60,"house":126.4,"enhance":126.4},"1394":{"level":85,"house":161.6,"enhance":161.6},"1395":{"level":99,"house":340,"enhance":340},"1572":{"level":105,"house":116,"enhance":116},"1573":{"level":105,"house":92,"enhance":92},"1575":{"level":105,"house":184,"enhance":184},"1576":{"level":105,"house":92,"enhance":92},"1629":{"level":95,"house":63.2,"enhance":63.2},"1630":{"level":95,"house":84,"enhance":84},"1631":{"level":95,"house":119.2,"enhance":119.2},"1632":{"level":99,"house":126.4,"enhance":126.4},"1633":{"level":99,"house":355.2,"enhance":355.2},"1634":{"level":99,"house":228.8,"enhance":228.8},"1635":{"level":99,"house":228.8,"enhance":228.8},"1698":{"level":105,"house":184,"enhance":184},"1699":{"level":105,"house":184,"enhance":184},"1711":{"level":105,"house":140,"enhance":140},"1712":{"level":105,"house":184,"enhance":184},"1718":{"level":105,"house":56,"enhance":56},"1719":{"level":105,"house":92,"enhance":92},"1770":{"level":1,"house":20.8,"enhance":20.8},"1771":{"level":15,"house":20.8,"enhance":20.8},"1772":{"level":30,"house":76.8,"enhance":76.8},"1773":{"level":60,"house":133.6,"enhance":133.6},"1774":{"level":85,"house":168.8,"enhance":168.8},"1838":{"level":100,"house":126.4,"enhance":126.4},"1839":{"level":105,"house":144,"enhance":144},"1840":{"level":110,"house":144,"enhance":144},"1841":{"level":100,"house":260,"enhance":260},"1842":{"level":105,"house":260,"enhance":260},"1843":{"level":110,"house":260,"enhance":260},"1853":{"level":100,"house":236,"enhance":236},"1854":{"level":100,"house":616,"enhance":616},"1855":{"level":100,"house":472,"enhance":472},"1856":{"level":100,"house":196,"enhance":196},"1857":{"level":100,"house":340,"enhance":340},"1858":{"level":100,"house":84,"enhance":84},"1859":{"level":100,"house":211.2,"enhance":211.2},"1860":{"level":100,"house":126.4,"enhance":126.4},"1861":{"level":100,"house":72,"enhance":72},"1862":{"level":100,"house":96,"enhance":96},"1863":{"level":100,"house":144,"enhance":144},"1864":{"level":100,"house":404,"enhance":404},"1865":{"level":100,"house":260,"enhance":260},"1866":{"level":100,"house":136,"enhance":136},"1867":{"level":105,"house":236,"enhance":236},"1868":{"level":105,"house":616,"enhance":616},"1869":{"level":105,"house":472,"enhance":472},"1870":{"level":105,"house":196,"enhance":196},"1871":{"level":105,"house":340,"enhance":340},"1872":{"level":105,"house":96,"enhance":96},"1873":{"level":105,"house":240,"enhance":240},"1874":{"level":105,"house":144,"enhance":144},"1875":{"level":105,"house":72,"enhance":72},"1876":{"level":105,"house":96,"enhance":96},"1877":{"level":105,"house":144,"enhance":144},"1878":{"level":105,"house":404,"enhance":404},"1879":{"level":105,"house":260,"enhance":260},"1880":{"level":105,"house":136,"enhance":136},"1881":{"level":110,"house":236,"enhance":236},"1882":{"level":110,"house":616,"enhance":616},"1883":{"level":110,"house":472,"enhance":472},"1884":{"level":110,"house":196,"enhance":196},"1885":{"level":110,"house":340,"enhance":340},"1886":{"level":110,"house":96,"enhance":96},"1887":{"level":110,"house":240,"enhance":240},"1888":{"level":110,"house":144,"enhance":144},"1889":{"level":110,"house":72,"enhance":72},"1890":{"level":110,"house":96,"enhance":96},"1891":{"level":110,"house":144,"enhance":144},"1892":{"level":110,"house":404,"enhance":404},"1893":{"level":110,"house":260,"enhance":260},"1894":{"level":110,"house":136,"enhance":136},"1962":{"level":30,"house":10.4,"enhance":10.4},"1963":{"level":60,"house":18.4,"enhance":18.4},"1964":{"level":85,"house":24,"enhance":24},"1965":{"level":45,"house":10.4,"enhance":10.4},"1966":{"level":60,"house":14.4,"enhance":14.4},"1967":{"level":75,"house":18.4,"enhance":18.4},"1968":{"level":40,"house":5.6,"enhance":5.6},"1969":{"level":60,"house":15.2,"enhance":15.2},"1970":{"level":80,"house":16.8,"enhance":16.8},"1974":{"level":100,"house":380,"enhance":380},"1975":{"level":105,"house":380,"enhance":380},"1976":{"level":110,"house":380,"enhance":380},"2001":{"level":1,"house":3.2,"boss":3.2,"enhance":3.2},"2002":{"level":1,"house":3.2,"boss":3.2,"enhance":3.2},"2003":{"level":15,"house":6.4,"boss":6.4,"enhance":6.4},"2004":{"level":30,"house":9.6,"boss":9.6,"enhance":9.6},"2005":{"level":40,"house":12.8,"boss":12.8,"enhance":12.8},"2006":{"level":55,"house":16,"boss":16,"enhance":16},"2007":{"level":65,"house":19.2,"boss":19.2,"enhance":19.2},"2008":{"level":85,"house":22.4,"boss":22.4,"enhance":22.4},"2010":{"level":1,"house":3.2,"boss":3.2,"enhance":3.2},"2011":{"level":15,"house":6.4,"boss":6.4,"enhance":6.4},"2012":{"level":30,"house":9.6,"boss":9.6,"enhance":9.6},"2013":{"level":45,"house":12.8,"boss":12.8,"enhance":12.8},"2014":{"level":60,"house":16,"boss":16,"enhance":16},"2015":{"level":75,"house":19.2,"boss":19.2,"enhance":19.2},"2020":{"level":1,"house":3.2,"boss":3.2,"enhance":3.2},"2021":{"level":5,"house":6.4,"boss":6.4,"enhance":6.4},"2022":{"level":20,"house":9.6,"boss":9.6,"enhance":9.6},"2023":{"level":30,"house":12.8,"boss":12.8,"enhance":12.8},"2024":{"level":45,"house":16,"boss":16,"enhance":16},"2025":{"level":60,"house":19.2,"boss":19.2,"enhance":19.2},"2026":{"level":75,"house":22.4,"boss":22.4,"enhance":22.4},"2027":{"level":90,"house":25.6,"boss":25.6,"enhance":25.6},"2040":{"level":1,"house":9.6,"boss":9.6,"enhance":9.6},"2041":{"level":15,"house":9.6,"boss":9.6,"enhance":9.6},"2042":{"level":30,"house":51.2,"boss":51.2,"enhance":51.2},"2043":{"level":60,"house":92,"boss":92,"enhance":92},"2044":{"level":85,"house":117.6,"boss":117.6,"enhance":117.6},"2061":{"level":5,"house":9.6,"boss":9.6,"enhance":9.6},"2062":{"level":20,"house":15.2,"boss":15.2,"enhance":15.2},"2063":{"level":30,"house":20,"boss":20,"enhance":20},"2064":{"level":45,"house":25.6,"boss":25.6,"enhance":25.6},"2065":{"level":60,"house":30.4,"boss":30.4,"enhance":30.4},"2066":{"level":75,"house":35.2,"boss":35.2,"enhance":35.2},"2067":{"level":90,"house":40.8,"boss":40.8,"enhance":40.8},"2081":{"level":15,"house":28,"enhance":28},"2082":{"level":30,"house":140.8,"enhance":140.8},"2083":{"level":60,"house":252.8,"enhance":252.8},"2084":{"level":85,"house":323.2,"enhance":323.2},"2086":{"level":15,"house":28,"enhance":28},"2087":{"level":30,"house":91.2,"enhance":91.2},"2088":{"level":60,"house":161.6,"enhance":161.6},"2089":{"level":85,"house":204,"enhance":204},"2091":{"level":15,"house":28,"enhance":28},"2092":{"level":30,"house":140.8,"enhance":140.8},"2093":{"level":60,"house":252.8,"enhance":252.8},"2094":{"level":85,"house":323.2,"enhance":323.2},"2100":{"level":50,"house":6.4,"enhance":6.4},"2110":{"level":1,"house":13.6,"enhance":13.6},"2111":{"level":15,"house":13.6,"enhance":13.6},"2112":{"level":30,"house":70.4,"enhance":70.4},"2113":{"level":60,"house":126.4,"enhance":126.4},"2114":{"level":85,"house":161.6,"enhance":161.6},"2115":{"level":1,"house":41.6,"enhance":41.6},"2116":{"level":15,"house":41.6,"enhance":41.6},"2117":{"level":30,"house":211.2,"enhance":211.2},"2118":{"level":60,"house":380,"enhance":380},"2119":{"level":85,"house":485.6,"enhance":485.6},"2120":{"level":1,"house":28,"enhance":28},"2121":{"level":15,"house":28,"enhance":28},"2122":{"level":30,"house":140.8,"enhance":140.8},"2123":{"level":60,"house":252.8,"enhance":252.8},"2124":{"level":85,"house":323.2,"enhance":323.2},"2125":{"level":1,"house":70.4,"enhance":70.4},"2126":{"level":15,"house":70.4,"enhance":70.4},"2127":{"level":30,"house":352,"enhance":352},"2128":{"level":60,"house":633.6,"enhance":633.6},"2129":{"level":85,"house":809.6,"enhance":809.6},"2130":{"level":1,"house":56,"enhance":56},"2131":{"level":15,"house":56,"enhance":56},"2132":{"level":30,"house":281.6,"enhance":281.6},"2133":{"level":60,"house":506.4,"enhance":506.4},"2134":{"level":85,"house":647.2,"enhance":647.2},"2140":{"level":1,"house":4.8,"boss":4.8,"enhance":4.8},"2141":{"level":15,"house":9.6,"boss":9.6,"enhance":9.6},"2142":{"level":30,"house":15.2,"boss":15.2,"enhance":15.2},"2143":{"level":45,"house":20,"boss":20,"enhance":20},"2144":{"level":60,"house":25.6,"boss":25.6,"enhance":25.6},"2145":{"level":75,"house":30.4,"boss":30.4,"enhance":30.4},"2146":{"level":1,"house":9.6,"boss":9.6,"enhance":9.6},"2147":{"level":15,"house":20,"boss":20,"enhance":20},"2148":{"level":30,"house":30.4,"boss":30.4,"enhance":30.4},"2149":{"level":45,"house":40.8,"boss":40.8,"enhance":40.8},"2150":{"level":60,"house":51.2,"boss":51.2,"enhance":51.2},"2151":{"level":75,"house":60.8,"boss":60.8,"enhance":60.8},"2152":{"level":1,"house":9.6,"boss":9.6,"enhance":9.6},"2153":{"level":15,"house":20,"boss":20,"enhance":20},"2154":{"level":30,"house":30.4,"boss":30.4,"enhance":30.4},"2155":{"level":45,"house":40.8,"boss":40.8,"enhance":40.8},"2156":{"level":60,"house":51.2,"boss":51.2,"enhance":51.2},"2157":{"level":75,"house":60.8,"boss":60.8,"enhance":60.8},"2163":{"level":45,"house":24,"enhance":24},"2164":{"level":60,"house":28,"enhance":28},"2165":{"level":75,"house":36,"enhance":36},"2170":{"level":1,"house":4,"boss":4,"enhance":4},"2171":{"level":15,"house":12,"boss":12,"enhance":12},"2172":{"level":30,"house":16,"boss":16,"enhance":16},"2173":{"level":45,"house":24,"boss":24,"enhance":24},"2174":{"level":60,"house":28,"boss":28,"enhance":28},"2175":{"level":75,"house":36,"boss":36,"enhance":36},"2180":{"level":1,"house":9.6,"enhance":9.6},"2181":{"level":20,"house":35.2,"enhance":35.2},"2182":{"level":45,"house":48.8,"enhance":48.8},"2183":{"level":75,"house":189.6,"enhance":189.6},"2184":{"level":30,"house":35.2,"enhance":35.2},"2185":{"level":55,"house":48.8,"enhance":48.8},"2186":{"level":85,"house":189.6,"enhance":189.6},"2191":{"level":25,"house":20,"enhance":20},"2192":{"level":65,"house":32,"enhance":32},"2193":{"level":10,"house":8,"boss":8,"enhance":8},"2194":{"level":35,"house":20,"boss":20,"enhance":20},"2195":{"level":65,"house":32,"boss":32,"enhance":32},"2220":{"level":1,"house":15.2,"boss":15.2,"enhance":15.2},"2221":{"level":35,"house":45.6,"boss":45.6,"enhance":45.6},"2222":{"level":60,"house":66.4,"boss":66.4,"enhance":66.4},"2223":{"level":80,"house":102.4,"boss":102.4,"enhance":102.4},"2224":{"level":95,"house":92,"boss":92,"enhance":92},"2225":{"level":20,"house":25.6,"boss":25.6,"enhance":25.6},"2226":{"level":50,"house":51.2,"boss":51.2,"enhance":51.2},"2227":{"level":70,"house":71.2,"boss":71.2,"enhance":71.2},"2300":{"level":1,"house":2.8,"boss":2.8,"enhance":2.8},"2301":{"level":25,"house":8.4,"boss":8.4,"enhance":8.4},"2302":{"level":50,"house":14,"boss":14,"enhance":14},"2303":{"level":75,"house":19.6,"boss":19.6,"enhance":19.6},"2304":{"level":1,"house":9.6,"boss":9.6,"enhance":9.6},"2305":{"level":1,"house":25.6,"boss":25.6,"enhance":25.6},"2306":{"level":1,"house":15.2,"boss":15.2,"enhance":15.2},"2307":{"level":25,"house":30.4,"boss":30.4,"enhance":30.4},"2308":{"level":25,"house":76.8,"boss":76.8,"enhance":76.8},"2309":{"level":25,"house":45.6,"boss":45.6,"enhance":45.6},"2310":{"level":50,"house":51.2,"boss":51.2,"enhance":51.2},"2311":{"level":50,"house":128,"boss":128,"enhance":128},"2312":{"level":50,"house":76.8,"boss":76.8,"enhance":76.8},"2313":{"level":75,"house":71.2,"boss":71.2,"enhance":71.2},"2314":{"level":75,"house":179.2,"boss":179.2,"enhance":179.2},"2315":{"level":75,"house":107.2,"boss":107.2,"enhance":107.2},"2329":{"level":1,"house":15.2,"enhance":15.2},"2330":{"level":15,"house":30.4,"enhance":30.4},"2331":{"level":30,"house":45.6,"enhance":45.6},"2332":{"level":60,"house":81.6,"enhance":81.6},"2333":{"level":85,"house":107.2,"enhance":107.2},"2334":{"level":1,"house":15.2,"boss":15.2,"enhance":15.2},"2335":{"level":25,"house":56,"boss":56,"enhance":56},"2336":{"level":50,"house":102.4,"boss":102.4,"enhance":102.4},"2337":{"level":75,"house":179.2,"boss":179.2,"enhance":179.2},"2344":{"level":90,"house":128,"boss":128,"enhance":128},"2345":{"level":90,"house":348,"boss":348,"enhance":348},"2346":{"level":90,"house":220,"boss":220,"enhance":220},"2347":{"level":95,"house":122.4,"enhance":122.4},"2348":{"level":99,"house":184,"enhance":184},"2349":{"level":90,"house":220,"boss":220,"enhance":220},"2350":{"level":99,"house":392,"enhance":392},"2351":{"level":99,"house":760,"enhance":760},"2352":{"level":99,"house":472,"enhance":472},"2353":{"level":99,"house":1232,"enhance":1232},"2354":{"level":99,"house":944,"enhance":944},"2360":{"level":1,"house":13.6,"enhance":13.6},"2361":{"level":15,"house":13.6,"enhance":13.6},"2362":{"level":30,"house":70.4,"enhance":70.4},"2363":{"level":60,"house":126.4,"enhance":126.4},"2364":{"level":85,"house":161.6,"enhance":161.6},"2365":{"level":1,"house":28,"enhance":28},"2366":{"level":15,"house":28,"enhance":28},"2367":{"level":30,"house":140.8,"enhance":140.8},"2368":{"level":60,"house":252.8,"enhance":252.8},"2369":{"level":85,"house":323.2,"enhance":323.2},"2370":{"level":1,"house":13.6,"enhance":13.6},"2371":{"level":15,"house":13.6,"enhance":13.6},"2372":{"level":30,"house":70.4,"enhance":70.4},"2373":{"level":60,"house":126.4,"enhance":126.4},"2374":{"level":85,"house":161.6,"enhance":161.6},"2375":{"level":1,"house":13.6,"enhance":13.6},"2376":{"level":15,"house":13.6,"enhance":13.6},"2377":{"level":30,"house":70.4,"enhance":70.4},"2378":{"level":60,"house":126.4,"enhance":126.4},"2379":{"level":85,"house":161.6,"enhance":161.6},"2380":{"level":1,"house":28,"enhance":28},"2381":{"level":15,"house":28,"enhance":28},"2382":{"level":30,"house":140.8,"enhance":140.8},"2383":{"level":60,"house":252.8,"enhance":252.8},"2384":{"level":85,"house":323.2,"enhance":323.2},"2385":{"level":1,"house":28,"enhance":28},"2386":{"level":15,"house":41.6,"enhance":41.6},"2387":{"level":30,"house":112,"enhance":112},"2388":{"level":60,"house":196.8,"enhance":196.8},"2389":{"level":85,"house":246.4,"enhance":246.4},"2390":{"level":1,"house":28,"enhance":28},"2391":{"level":15,"house":28,"enhance":28},"2392":{"level":30,"house":140.8,"enhance":140.8},"2393":{"level":60,"house":252.8,"enhance":252.8},"2394":{"level":85,"house":323.2,"enhance":323.2},"2395":{"level":99,"house":680,"enhance":680},"2572":{"level":105,"house":232,"enhance":232},"2573":{"level":105,"house":184,"enhance":184},"2575":{"level":105,"house":368,"enhance":368},"2576":{"level":105,"house":184,"enhance":184},"2629":{"level":95,"house":126.4,"enhance":126.4},"2630":{"level":95,"house":168.8,"enhance":168.8},"2631":{"level":95,"house":239.2,"enhance":239.2},"2632":{"level":99,"house":252.8,"enhance":252.8},"2633":{"level":99,"house":710.4,"enhance":710.4},"2634":{"level":99,"house":457.6,"enhance":457.6},"2635":{"level":99,"house":457.6,"enhance":457.6},"2698":{"level":105,"house":368,"enhance":368},"2699":{"level":105,"house":368,"enhance":368},"2711":{"level":105,"house":280,"enhance":280},"2712":{"level":105,"house":368,"enhance":368},"2718":{"level":105,"house":112,"enhance":112},"2719":{"level":105,"house":184,"enhance":184},"2770":{"level":1,"house":41.6,"enhance":41.6},"2771":{"level":15,"house":41.6,"enhance":41.6},"2772":{"level":30,"house":154.4,"enhance":154.4},"2773":{"level":60,"house":267.2,"enhance":267.2},"2774":{"level":85,"house":337.6,"enhance":337.6},"2838":{"level":100,"house":252.8,"enhance":252.8},"2839":{"level":105,"house":288,"enhance":288},"2840":{"level":110,"house":288,"enhance":288},"2841":{"level":100,"house":520,"enhance":520},"2842":{"level":105,"house":520,"enhance":520},"2843":{"level":110,"house":520,"enhance":520},"2853":{"level":100,"house":472,"enhance":472},"2854":{"level":100,"house":1232,"enhance":1232},"2855":{"level":100,"house":944,"enhance":944},"2856":{"level":100,"house":392,"enhance":392},"2857":{"level":100,"house":680,"enhance":680},"2858":{"level":100,"house":168.8,"enhance":168.8},"2859":{"level":100,"house":422.4,"enhance":422.4},"2860":{"level":100,"house":252.8,"enhance":252.8},"2861":{"level":100,"house":144,"enhance":144},"2862":{"level":100,"house":192,"enhance":192},"2863":{"level":100,"house":288,"enhance":288},"2864":{"level":100,"house":808,"enhance":808},"2865":{"level":100,"house":520,"enhance":520},"2866":{"level":100,"house":272,"enhance":272},"2867":{"level":105,"house":472,"enhance":472},"2868":{"level":105,"house":1232,"enhance":1232},"2869":{"level":105,"house":944,"enhance":944},"2870":{"level":105,"house":392,"enhance":392},"2871":{"level":105,"house":680,"enhance":680},"2872":{"level":105,"house":192,"enhance":192},"2873":{"level":105,"house":480,"enhance":480},"2874":{"level":105,"house":288,"enhance":288},"2875":{"level":105,"house":144,"enhance":144},"2876":{"level":105,"house":192,"enhance":192},"2877":{"level":105,"house":288,"enhance":288},"2878":{"level":105,"house":808,"enhance":808},"2879":{"level":105,"house":520,"enhance":520},"2880":{"level":105,"house":272,"enhance":272},"2881":{"level":110,"house":472,"enhance":472},"2882":{"level":110,"house":1232,"enhance":1232},"2883":{"level":110,"house":944,"enhance":944},"2884":{"level":110,"house":392,"enhance":392},"2885":{"level":110,"house":680,"enhance":680},"2886":{"level":110,"house":192,"enhance":192},"2887":{"level":110,"house":480,"enhance":480},"2888":{"level":110,"house":288,"enhance":288},"2889":{"level":110,"house":144,"enhance":144},"2890":{"level":110,"house":192,"enhance":192},"2891":{"level":110,"house":288,"enhance":288},"2892":{"level":110,"house":808,"enhance":808},"2893":{"level":110,"house":520,"enhance":520},"2894":{"level":110,"house":272,"enhance":272},"2962":{"level":30,"house":20.8,"enhance":20.8},"2963":{"level":60,"house":37.6,"enhance":37.6},"2964":{"level":85,"house":48,"enhance":48},"2965":{"level":45,"house":20.8,"enhance":20.8},"2966":{"level":60,"house":28.8,"enhance":28.8},"2967":{"level":75,"house":36.8,"enhance":36.8},"2968":{"level":40,"house":12,"enhance":12},"2969":{"level":60,"house":30.4,"enhance":30.4},"2970":{"level":80,"house":33.6,"enhance":33.6},"2974":{"level":100,"house":760,"enhance":760},"2975":{"level":105,"house":760,"enhance":760},"2976":{"level":110,"house":760,"enhance":760},"3001":{"level":1,"house":6.4,"boss":6.4,"enhance":6.4},"3002":{"level":1,"house":6.4,"boss":6.4,"enhance":6.4},"3003":{"level":15,"house":12.8,"boss":12.8,"enhance":12.8},"3004":{"level":30,"house":19.2,"boss":19.2,"enhance":19.2},"3005":{"level":40,"house":25.6,"boss":25.6,"enhance":25.6},"3006":{"level":55,"house":32,"boss":32,"enhance":32},"3007":{"level":65,"house":38.4,"boss":38.4,"enhance":38.4},"3008":{"level":85,"house":44.8,"boss":44.8,"enhance":44.8},"3010":{"level":1,"house":6.4,"boss":6.4,"enhance":6.4},"3011":{"level":15,"house":12.8,"boss":12.8,"enhance":12.8},"3012":{"level":30,"house":19.2,"boss":19.2,"enhance":19.2},"3013":{"level":45,"house":25.6,"boss":25.6,"enhance":25.6},"3014":{"level":60,"house":32,"boss":32,"enhance":32},"3015":{"level":75,"house":38.4,"boss":38.4,"enhance":38.4},"3020":{"level":1,"house":6.4,"boss":6.4,"enhance":6.4},"3021":{"level":5,"house":12.8,"boss":12.8,"enhance":12.8},"3022":{"level":20,"house":19.2,"boss":19.2,"enhance":19.2},"3023":{"level":30,"house":25.6,"boss":25.6,"enhance":25.6},"3024":{"level":45,"house":32,"boss":32,"enhance":32},"3025":{"level":60,"house":38.4,"boss":38.4,"enhance":38.4},"3026":{"level":75,"house":44.8,"boss":44.8,"enhance":44.8},"3027":{"level":90,"house":51.2,"boss":51.2,"enhance":51.2},"3040":{"level":1,"house":20,"boss":20,"enhance":20},"3041":{"level":15,"house":20,"boss":20,"enhance":20},"3042":{"level":30,"house":102.4,"boss":102.4,"enhance":102.4},"3043":{"level":60,"house":184,"boss":184,"enhance":184},"3044":{"level":85,"house":235.2,"boss":235.2,"enhance":235.2},"3061":{"level":5,"house":20,"boss":20,"enhance":20},"3062":{"level":20,"house":30.4,"boss":30.4,"enhance":30.4},"3063":{"level":30,"house":40.8,"boss":40.8,"enhance":40.8},"3064":{"level":45,"house":51.2,"boss":51.2,"enhance":51.2},"3065":{"level":60,"house":60.8,"boss":60.8,"enhance":60.8},"3066":{"level":75,"house":71.2,"boss":71.2,"enhance":71.2},"3067":{"level":90,"house":81.6,"boss":81.6,"enhance":81.6},"3081":{"level":15,"house":56,"enhance":56},"3082":{"level":30,"house":281.6,"enhance":281.6},"3083":{"level":60,"house":506.4,"enhance":506.4},"3084":{"level":85,"house":647.2,"enhance":647.2},"3086":{"level":15,"house":56,"enhance":56},"3087":{"level":30,"house":182.4,"enhance":182.4},"3088":{"level":60,"house":323.2,"enhance":323.2},"3089":{"level":85,"house":408,"enhance":408},"3091":{"level":15,"house":56,"enhance":56},"3092":{"level":30,"house":281.6,"enhance":281.6},"3093":{"level":60,"house":506.4,"enhance":506.4},"3094":{"level":85,"house":647.2,"enhance":647.2},"3100":{"level":50,"house":12.8,"enhance":12.8},"3110":{"level":1,"house":28,"enhance":28},"3111":{"level":15,"house":28,"enhance":28},"3112":{"level":30,"house":140.8,"enhance":140.8},"3113":{"level":60,"house":252.8,"enhance":252.8},"3114":{"level":85,"house":323.2,"enhance":323.2},"3115":{"level":1,"house":84,"enhance":84},"3116":{"level":15,"house":84,"enhance":84},"3117":{"level":30,"house":422.4,"enhance":422.4},"3118":{"level":60,"house":760,"enhance":760},"3119":{"level":85,"house":971.2,"enhance":971.2},"3120":{"level":1,"house":56,"enhance":56},"3121":{"level":15,"house":56,"enhance":56},"3122":{"level":30,"house":281.6,"enhance":281.6},"3123":{"level":60,"house":506.4,"enhance":506.4},"3124":{"level":85,"house":647.2,"enhance":647.2},"3125":{"level":1,"house":140.8,"enhance":140.8},"3126":{"level":15,"house":140.8,"enhance":140.8},"3127":{"level":30,"house":704,"enhance":704},"3128":{"level":60,"house":1267.2,"enhance":1267.2},"3129":{"level":85,"house":1619.2,"enhance":1619.2},"3130":{"level":1,"house":112,"enhance":112},"3131":{"level":15,"house":112,"enhance":112},"3132":{"level":30,"house":563.2,"enhance":563.2},"3133":{"level":60,"house":1013.6,"enhance":1013.6},"3134":{"level":85,"house":1295.2,"enhance":1295.2},"3140":{"level":1,"house":9.6,"boss":9.6,"enhance":9.6},"3141":{"level":15,"house":20,"boss":20,"enhance":20},"3142":{"level":30,"house":30.4,"boss":30.4,"enhance":30.4},"3143":{"level":45,"house":40.8,"boss":40.8,"enhance":40.8},"3144":{"level":60,"house":51.2,"boss":51.2,"enhance":51.2},"3145":{"level":75,"house":60.8,"boss":60.8,"enhance":60.8},"3146":{"level":1,"house":20,"boss":20,"enhance":20},"3147":{"level":15,"house":40.8,"boss":40.8,"enhance":40.8},"3148":{"level":30,"house":60.8,"boss":60.8,"enhance":60.8},"3149":{"level":45,"house":81.6,"boss":81.6,"enhance":81.6},"3150":{"level":60,"house":102.4,"boss":102.4,"enhance":102.4},"3151":{"level":75,"house":122.4,"boss":122.4,"enhance":122.4},"3152":{"level":1,"house":20,"boss":20,"enhance":20},"3153":{"level":15,"house":40.8,"boss":40.8,"enhance":40.8},"3154":{"level":30,"house":60.8,"boss":60.8,"enhance":60.8},"3155":{"level":45,"house":81.6,"boss":81.6,"enhance":81.6},"3156":{"level":60,"house":102.4,"boss":102.4,"enhance":102.4},"3157":{"level":75,"house":122.4,"boss":122.4,"enhance":122.4},"3163":{"level":45,"house":48,"enhance":48},"3164":{"level":60,"house":56,"enhance":56},"3165":{"level":75,"house":72,"enhance":72},"3170":{"level":1,"house":8,"boss":8,"enhance":8},"3171":{"level":15,"house":24,"boss":24,"enhance":24},"3172":{"level":30,"house":32,"boss":32,"enhance":32},"3173":{"level":45,"house":48,"boss":48,"enhance":48},"3174":{"level":60,"house":56,"boss":56,"enhance":56},"3175":{"level":75,"house":72,"boss":72,"enhance":72},"3180":{"level":1,"house":20,"enhance":20},"3181":{"level":20,"house":70.4,"enhance":70.4},"3182":{"level":45,"house":98.4,"enhance":98.4},"3183":{"level":75,"house":380,"enhance":380},"3184":{"level":30,"house":70.4,"enhance":70.4},"3185":{"level":55,"house":98.4,"enhance":98.4},"3186":{"level":85,"house":380,"enhance":380},"3191":{"level":25,"house":40,"enhance":40},"3192":{"level":65,"house":64,"enhance":64},"3193":{"level":10,"house":16,"boss":16,"enhance":16},"3194":{"level":35,"house":40,"boss":40,"enhance":40},"3195":{"level":65,"house":64,"boss":64,"enhance":64},"3220":{"level":1,"house":30.4,"boss":30.4,"enhance":30.4},"3221":{"level":35,"house":92,"boss":92,"enhance":92},"3222":{"level":60,"house":132.8,"boss":132.8,"enhance":132.8},"3223":{"level":80,"house":204.8,"boss":204.8,"enhance":204.8},"3224":{"level":95,"house":184,"boss":184,"enhance":184},"3225":{"level":20,"house":51.2,"boss":51.2,"enhance":51.2},"3226":{"level":50,"house":102.4,"boss":102.4,"enhance":102.4},"3227":{"level":70,"house":143.2,"boss":143.2,"enhance":143.2},"3300":{"level":1,"house":5.6,"boss":5.6,"enhance":5.6},"3301":{"level":25,"house":16.8,"boss":16.8,"enhance":16.8},"3302":{"level":50,"house":28,"boss":28,"enhance":28},"3303":{"level":75,"house":39.2,"boss":39.2,"enhance":39.2},"3304":{"level":1,"house":20,"boss":20,"enhance":20},"3305":{"level":1,"house":51.2,"boss":51.2,"enhance":51.2},"3306":{"level":1,"house":30.4,"boss":30.4,"enhance":30.4},"3307":{"level":25,"house":60.8,"boss":60.8,"enhance":60.8},"3308":{"level":25,"house":153.6,"boss":153.6,"enhance":153.6},"3309":{"level":25,"house":92,"boss":92,"enhance":92},"3310":{"level":50,"house":102.4,"boss":102.4,"enhance":102.4},"3311":{"level":50,"house":256,"boss":256,"enhance":256},"3312":{"level":50,"house":153.6,"boss":153.6,"enhance":153.6},"3313":{"level":75,"house":143.2,"boss":143.2,"enhance":143.2},"3314":{"level":75,"house":358.4,"boss":358.4,"enhance":358.4},"3315":{"level":75,"house":214.4,"boss":214.4,"enhance":214.4},"3329":{"level":1,"house":30.4,"enhance":30.4},"3330":{"level":15,"house":60.8,"enhance":60.8},"3331":{"level":30,"house":92,"enhance":92},"3332":{"level":60,"house":163.2,"enhance":163.2},"3333":{"level":85,"house":214.4,"enhance":214.4},"3334":{"level":1,"house":30.4,"boss":30.4,"enhance":30.4},"3335":{"level":25,"house":112,"boss":112,"enhance":112},"3336":{"level":50,"house":204.8,"boss":204.8,"enhance":204.8},"3337":{"level":75,"house":358.4,"boss":358.4,"enhance":358.4},"3344":{"level":90,"house":256,"boss":256,"enhance":256},"3345":{"level":90,"house":696,"boss":696,"enhance":696},"3346":{"level":90,"house":440,"boss":440,"enhance":440},"3347":{"level":95,"house":245.6,"enhance":245.6},"3348":{"level":99,"house":368,"enhance":368},"3349":{"level":90,"house":440,"boss":440,"enhance":440},"3350":{"level":99,"house":784,"enhance":784},"3351":{"level":99,"house":1520,"enhance":1520},"3352":{"level":99,"house":944,"enhance":944},"3353":{"level":99,"house":2464,"enhance":2464},"3354":{"level":99,"house":1888,"enhance":1888},"3360":{"level":1,"house":28,"enhance":28},"3361":{"level":15,"house":28,"enhance":28},"3362":{"level":30,"house":140.8,"enhance":140.8},"3363":{"level":60,"house":252.8,"enhance":252.8},"3364":{"level":85,"house":323.2,"enhance":323.2},"3365":{"level":1,"house":56,"enhance":56},"3366":{"level":15,"house":56,"enhance":56},"3367":{"level":30,"house":281.6,"enhance":281.6},"3368":{"level":60,"house":506.4,"enhance":506.4},"3369":{"level":85,"house":647.2,"enhance":647.2},"3370":{"level":1,"house":28,"enhance":28},"3371":{"level":15,"house":28,"enhance":28},"3372":{"level":30,"house":140.8,"enhance":140.8},"3373":{"level":60,"house":252.8,"enhance":252.8},"3374":{"level":85,"house":323.2,"enhance":323.2},"3375":{"level":1,"house":28,"enhance":28},"3376":{"level":15,"house":28,"enhance":28},"3377":{"level":30,"house":140.8,"enhance":140.8},"3378":{"level":60,"house":252.8,"enhance":252.8},"3379":{"level":85,"house":323.2,"enhance":323.2},"3380":{"level":1,"house":56,"enhance":56},"3381":{"level":15,"house":56,"enhance":56},"3382":{"level":30,"house":281.6,"enhance":281.6},"3383":{"level":60,"house":506.4,"enhance":506.4},"3384":{"level":85,"house":647.2,"enhance":647.2},"3385":{"level":1,"house":56,"enhance":56},"3386":{"level":15,"house":84,"enhance":84},"3387":{"level":30,"house":224.8,"enhance":224.8},"3388":{"level":60,"house":393.6,"enhance":393.6},"3389":{"level":85,"house":492.8,"enhance":492.8},"3390":{"level":1,"house":56,"enhance":56},"3391":{"level":15,"house":56,"enhance":56},"3392":{"level":30,"house":281.6,"enhance":281.6},"3393":{"level":60,"house":506.4,"enhance":506.4},"3394":{"level":85,"house":647.2,"enhance":647.2},"3395":{"level":99,"house":1360,"enhance":1360},"3572":{"level":105,"house":464,"enhance":464},"3573":{"level":105,"house":368,"enhance":368},"3575":{"level":105,"house":736,"enhance":736},"3576":{"level":105,"house":368,"enhance":368},"3629":{"level":95,"house":252.8,"enhance":252.8},"3630":{"level":95,"house":337.6,"enhance":337.6},"3631":{"level":95,"house":478.4,"enhance":478.4},"3632":{"level":99,"house":506.4,"enhance":506.4},"3633":{"level":99,"house":1421.6,"enhance":1421.6},"3634":{"level":99,"house":915.2,"enhance":915.2},"3635":{"level":99,"house":915.2,"enhance":915.2},"3698":{"level":105,"house":736,"enhance":736},"3699":{"level":105,"house":736,"enhance":736},"3711":{"level":105,"house":560,"enhance":560},"3712":{"level":105,"house":736,"enhance":736},"3718":{"level":105,"house":224.8,"enhance":224.8},"3719":{"level":105,"house":368,"enhance":368},"3770":{"level":1,"house":84,"enhance":84},"3771":{"level":15,"house":84,"enhance":84},"3772":{"level":30,"house":309.6,"enhance":309.6},"3773":{"level":60,"house":534.4,"enhance":534.4},"3774":{"level":85,"house":675.2,"enhance":675.2},"3838":{"level":100,"house":506.4,"enhance":506.4},"3839":{"level":105,"house":576,"enhance":576},"3840":{"level":110,"house":576,"enhance":576},"3841":{"level":100,"house":1040,"enhance":1040},"3842":{"level":105,"house":1040,"enhance":1040},"3843":{"level":110,"house":1040,"enhance":1040},"3853":{"level":100,"house":944,"enhance":944},"3854":{"level":100,"house":2464,"enhance":2464},"3855":{"level":100,"house":1888,"enhance":1888},"3856":{"level":100,"house":784,"enhance":784},"3857":{"level":100,"house":1360,"enhance":1360},"3858":{"level":100,"house":337.6,"enhance":337.6},"3859":{"level":100,"house":844.8,"enhance":844.8},"3860":{"level":100,"house":506.4,"enhance":506.4},"3861":{"level":100,"house":288,"enhance":288},"3862":{"level":100,"house":384,"enhance":384},"3863":{"level":100,"house":576,"enhance":576},"3864":{"level":100,"house":1616,"enhance":1616},"3865":{"level":100,"house":1040,"enhance":1040},"3866":{"level":100,"house":544,"enhance":544},"3867":{"level":105,"house":944,"enhance":944},"3868":{"level":105,"house":2464,"enhance":2464},"3869":{"level":105,"house":1888,"enhance":1888},"3870":{"level":105,"house":784,"enhance":784},"3871":{"level":105,"house":1360,"enhance":1360},"3872":{"level":105,"house":384,"enhance":384},"3873":{"level":105,"house":960,"enhance":960},"3874":{"level":105,"house":576,"enhance":576},"3875":{"level":105,"house":288,"enhance":288},"3876":{"level":105,"house":384,"enhance":384},"3877":{"level":105,"house":576,"enhance":576},"3878":{"level":105,"house":1616,"enhance":1616},"3879":{"level":105,"house":1040,"enhance":1040},"3880":{"level":105,"house":544,"enhance":544},"3881":{"level":110,"house":944,"enhance":944},"3882":{"level":110,"house":2464,"enhance":2464},"3883":{"level":110,"house":1888,"enhance":1888},"3884":{"level":110,"house":784,"enhance":784},"3885":{"level":110,"house":1360,"enhance":1360},"3886":{"level":110,"house":384,"enhance":384},"3887":{"level":110,"house":960,"enhance":960},"3888":{"level":110,"house":576,"enhance":576},"3889":{"level":110,"house":288,"enhance":288},"3890":{"level":110,"house":384,"enhance":384},"3891":{"level":110,"house":576,"enhance":576},"3892":{"level":110,"house":1616,"enhance":1616},"3893":{"level":110,"house":1040,"enhance":1040},"3894":{"level":110,"house":544,"enhance":544},"3962":{"level":30,"house":41.6,"enhance":41.6},"3963":{"level":60,"house":76,"enhance":76},"3964":{"level":85,"house":96.8,"enhance":96.8},"3965":{"level":45,"house":42.4,"enhance":42.4},"3966":{"level":60,"house":57.6,"enhance":57.6},"3967":{"level":75,"house":73.6,"enhance":73.6},"3968":{"level":40,"house":24,"enhance":24},"3969":{"level":60,"house":60.8,"enhance":60.8},"3970":{"level":80,"house":67.2,"enhance":67.2},"3974":{"level":100,"house":1520,"enhance":1520},"3975":{"level":105,"house":1520,"enhance":1520},"3976":{"level":110,"house":1520,"enhance":1520},"4001":{"level":1,"house":12.8,"boss":12.8,"enhance":12.8},"4002":{"level":1,"house":12.8,"boss":12.8,"enhance":12.8},"4003":{"level":15,"house":25.6,"boss":25.6,"enhance":25.6},"4004":{"level":30,"house":38.4,"boss":38.4,"enhance":38.4},"4005":{"level":40,"house":51.2,"boss":51.2,"enhance":51.2},"4006":{"level":55,"house":64,"boss":64,"enhance":64},"4007":{"level":65,"house":76.8,"boss":76.8,"enhance":76.8},"4008":{"level":85,"house":89.6,"boss":89.6,"enhance":89.6},"4010":{"level":1,"house":12.8,"boss":12.8,"enhance":12.8},"4011":{"level":15,"house":25.6,"boss":25.6,"enhance":25.6},"4012":{"level":30,"house":38.4,"boss":38.4,"enhance":38.4},"4013":{"level":45,"house":51.2,"boss":51.2,"enhance":51.2},"4014":{"level":60,"house":64,"boss":64,"enhance":64},"4015":{"level":75,"house":76.8,"boss":76.8,"enhance":76.8},"4020":{"level":1,"house":12.8,"boss":12.8,"enhance":12.8},"4021":{"level":5,"house":25.6,"boss":25.6,"enhance":25.6},"4022":{"level":20,"house":38.4,"boss":38.4,"enhance":38.4},"4023":{"level":30,"house":51.2,"boss":51.2,"enhance":51.2},"4024":{"level":45,"house":64,"boss":64,"enhance":64},"4025":{"level":60,"house":76.8,"boss":76.8,"enhance":76.8},"4026":{"level":75,"house":89.6,"boss":89.6,"enhance":89.6},"4027":{"level":90,"house":102.4,"boss":102.4,"enhance":102.4},"4040":{"level":1,"house":40.8,"boss":40.8,"enhance":40.8},"4041":{"level":15,"house":40.8,"boss":40.8,"enhance":40.8},"4042":{"level":30,"house":204.8,"boss":204.8,"enhance":204.8},"4043":{"level":60,"house":368,"boss":368,"enhance":368},"4044":{"level":85,"house":470.4,"boss":470.4,"enhance":470.4},"4061":{"level":5,"house":40.8,"boss":40.8,"enhance":40.8},"4062":{"level":20,"house":60.8,"boss":60.8,"enhance":60.8},"4063":{"level":30,"house":81.6,"boss":81.6,"enhance":81.6},"4064":{"level":45,"house":102.4,"boss":102.4,"enhance":102.4},"4065":{"level":60,"house":122.4,"boss":122.4,"enhance":122.4},"4066":{"level":75,"house":143.2,"boss":143.2,"enhance":143.2},"4067":{"level":90,"house":163.2,"boss":163.2,"enhance":163.2},"4081":{"level":15,"house":112,"enhance":112},"4082":{"level":30,"house":563.2,"enhance":563.2},"4083":{"level":60,"house":1013.6,"enhance":1013.6},"4084":{"level":85,"house":1295.2,"enhance":1295.2},"4086":{"level":15,"house":112,"enhance":112},"4087":{"level":30,"house":365.6,"enhance":365.6},"4088":{"level":60,"house":647.2,"enhance":647.2},"4089":{"level":85,"house":816,"enhance":816},"4091":{"level":15,"house":112,"enhance":112},"4092":{"level":30,"house":563.2,"enhance":563.2},"4093":{"level":60,"house":1013.6,"enhance":1013.6},"4094":{"level":85,"house":1295.2,"enhance":1295.2},"4100":{"level":50,"house":25.6,"enhance":25.6},"4110":{"level":1,"house":56,"enhance":56},"4111":{"level":15,"house":56,"enhance":56},"4112":{"level":30,"house":281.6,"enhance":281.6},"4113":{"level":60,"house":506.4,"enhance":506.4},"4114":{"level":85,"house":647.2,"enhance":647.2},"4115":{"level":1,"house":168.8,"enhance":168.8},"4116":{"level":15,"house":168.8,"enhance":168.8},"4117":{"level":30,"house":844.8,"enhance":844.8},"4118":{"level":60,"house":1520,"enhance":1520},"4119":{"level":85,"house":1942.4,"enhance":1942.4},"4120":{"level":1,"house":112,"enhance":112},"4121":{"level":15,"house":112,"enhance":112},"4122":{"level":30,"house":563.2,"enhance":563.2},"4123":{"level":60,"house":1013.6,"enhance":1013.6},"4124":{"level":85,"house":1295.2,"enhance":1295.2},"4125":{"level":1,"house":281.6,"enhance":281.6},"4126":{"level":15,"house":281.6,"enhance":281.6},"4127":{"level":30,"house":1408,"enhance":1408},"4128":{"level":60,"house":2534.4,"enhance":2534.4},"4129":{"level":85,"house":3238.4,"enhance":3238.4},"4130":{"level":1,"house":224.8,"enhance":224.8},"4131":{"level":15,"house":224.8,"enhance":224.8},"4132":{"level":30,"house":1126.4,"enhance":1126.4},"4133":{"level":60,"house":2027.2,"enhance":2027.2},"4134":{"level":85,"house":2590.4,"enhance":2590.4},"4140":{"level":1,"house":20,"boss":20,"enhance":20},"4141":{"level":15,"house":40.8,"boss":40.8,"enhance":40.8},"4142":{"level":30,"house":60.8,"boss":60.8,"enhance":60.8},"4143":{"level":45,"house":81.6,"boss":81.6,"enhance":81.6},"4144":{"level":60,"house":102.4,"boss":102.4,"enhance":102.4},"4145":{"level":75,"house":122.4,"boss":122.4,"enhance":122.4},"4146":{"level":1,"house":40.8,"boss":40.8,"enhance":40.8},"4147":{"level":15,"house":81.6,"boss":81.6,"enhance":81.6},"4148":{"level":30,"house":122.4,"boss":122.4,"enhance":122.4},"4149":{"level":45,"house":163.2,"boss":163.2,"enhance":163.2},"4150":{"level":60,"house":204.8,"boss":204.8,"enhance":204.8},"4151":{"level":75,"house":245.6,"boss":245.6,"enhance":245.6},"4152":{"level":1,"house":40.8,"boss":40.8,"enhance":40.8},"4153":{"level":15,"house":81.6,"boss":81.6,"enhance":81.6},"4154":{"level":30,"house":122.4,"boss":122.4,"enhance":122.4},"4155":{"level":45,"house":163.2,"boss":163.2,"enhance":163.2},"4156":{"level":60,"house":204.8,"boss":204.8,"enhance":204.8},"4157":{"level":75,"house":245.6,"boss":245.6,"enhance":245.6},"4163":{"level":45,"house":96,"enhance":96},"4164":{"level":60,"house":112,"enhance":112},"4165":{"level":75,"house":144,"enhance":144},"4170":{"level":1,"house":16,"boss":16,"enhance":16},"4171":{"level":15,"house":48,"boss":48,"enhance":48},"4172":{"level":30,"house":64,"boss":64,"enhance":64},"4173":{"level":45,"house":96,"boss":96,"enhance":96},"4174":{"level":60,"house":112,"boss":112,"enhance":112},"4175":{"level":75,"house":144,"boss":144,"enhance":144},"4180":{"level":1,"house":40.8,"enhance":40.8},"4181":{"level":20,"house":140.8,"enhance":140.8},"4182":{"level":45,"house":196.8,"enhance":196.8},"4183":{"level":75,"house":760,"enhance":760},"4184":{"level":30,"house":140.8,"enhance":140.8},"4185":{"level":55,"house":196.8,"enhance":196.8},"4186":{"level":85,"house":760,"enhance":760},"4191":{"level":25,"house":80,"enhance":80},"4192":{"level":65,"house":128,"enhance":128},"4193":{"level":10,"house":32,"boss":32,"enhance":32},"4194":{"level":35,"house":80,"boss":80,"enhance":80},"4195":{"level":65,"house":128,"boss":128,"enhance":128},"4220":{"level":1,"house":60.8,"boss":60.8,"enhance":60.8},"4221":{"level":35,"house":184,"boss":184,"enhance":184},"4222":{"level":60,"house":265.6,"boss":265.6,"enhance":265.6},"4223":{"level":80,"house":409.6,"boss":409.6,"enhance":409.6},"4224":{"level":95,"house":368,"boss":368,"enhance":368},"4225":{"level":20,"house":102.4,"boss":102.4,"enhance":102.4},"4226":{"level":50,"house":204.8,"boss":204.8,"enhance":204.8},"4227":{"level":70,"house":286.4,"boss":286.4,"enhance":286.4},"4300":{"level":1,"house":11.2,"boss":11.2,"enhance":11.2},"4301":{"level":25,"house":33.6,"boss":33.6,"enhance":33.6},"4302":{"level":50,"house":56,"boss":56,"enhance":56},"4303":{"level":75,"house":78.4,"boss":78.4,"enhance":78.4},"4304":{"level":1,"house":40.8,"boss":40.8,"enhance":40.8},"4305":{"level":1,"house":102.4,"boss":102.4,"enhance":102.4},"4306":{"level":1,"house":60.8,"boss":60.8,"enhance":60.8},"4307":{"level":25,"house":122.4,"boss":122.4,"enhance":122.4},"4308":{"level":25,"house":307.2,"boss":307.2,"enhance":307.2},"4309":{"level":25,"house":184,"boss":184,"enhance":184},"4310":{"level":50,"house":204.8,"boss":204.8,"enhance":204.8},"4311":{"level":50,"house":512,"boss":512,"enhance":512},"4312":{"level":50,"house":307.2,"boss":307.2,"enhance":307.2},"4313":{"level":75,"house":286.4,"boss":286.4,"enhance":286.4},"4314":{"level":75,"house":716.8,"boss":716.8,"enhance":716.8},"4315":{"level":75,"house":429.6,"boss":429.6,"enhance":429.6},"4329":{"level":1,"house":60.8,"enhance":60.8},"4330":{"level":15,"house":122.4,"enhance":122.4},"4331":{"level":30,"house":184,"enhance":184},"4332":{"level":60,"house":327.2,"enhance":327.2},"4333":{"level":85,"house":429.6,"enhance":429.6},"4334":{"level":1,"house":60.8,"boss":60.8,"enhance":60.8},"4335":{"level":25,"house":224.8,"boss":224.8,"enhance":224.8},"4336":{"level":50,"house":409.6,"boss":409.6,"enhance":409.6},"4337":{"level":75,"house":716.8,"boss":716.8,"enhance":716.8},"4344":{"level":90,"house":512,"boss":512,"enhance":512},"4345":{"level":90,"house":1392,"boss":1392,"enhance":1392},"4346":{"level":90,"house":880,"boss":880,"enhance":880},"4347":{"level":95,"house":491.2,"enhance":491.2},"4348":{"level":99,"house":736.8,"enhance":736.8},"4349":{"level":90,"house":880,"boss":880,"enhance":880},"4350":{"level":99,"house":1568,"enhance":1568},"4351":{"level":99,"house":3040,"enhance":3040},"4352":{"level":99,"house":1888,"enhance":1888},"4353":{"level":99,"house":4928,"enhance":4928},"4354":{"level":99,"house":3776,"enhance":3776},"4360":{"level":1,"house":56,"enhance":56},"4361":{"level":15,"house":56,"enhance":56},"4362":{"level":30,"house":281.6,"enhance":281.6},"4363":{"level":60,"house":506.4,"enhance":506.4},"4364":{"level":85,"house":647.2,"enhance":647.2},"4365":{"level":1,"house":112,"enhance":112},"4366":{"level":15,"house":112,"enhance":112},"4367":{"level":30,"house":563.2,"enhance":563.2},"4368":{"level":60,"house":1013.6,"enhance":1013.6},"4369":{"level":85,"house":1295.2,"enhance":1295.2},"4370":{"level":1,"house":56,"enhance":56},"4371":{"level":15,"house":56,"enhance":56},"4372":{"level":30,"house":281.6,"enhance":281.6},"4373":{"level":60,"house":506.4,"enhance":506.4},"4374":{"level":85,"house":647.2,"enhance":647.2},"4375":{"level":1,"house":56,"enhance":56},"4376":{"level":15,"house":56,"enhance":56},"4377":{"level":30,"house":281.6,"enhance":281.6},"4378":{"level":60,"house":506.4,"enhance":506.4},"4379":{"level":85,"house":647.2,"enhance":647.2},"4380":{"level":1,"house":112,"enhance":112},"4381":{"level":15,"house":112,"enhance":112},"4382":{"level":30,"house":563.2,"enhance":563.2},"4383":{"level":60,"house":1013.6,"enhance":1013.6},"4384":{"level":85,"house":1295.2,"enhance":1295.2},"4385":{"level":1,"house":112,"enhance":112},"4386":{"level":15,"house":168.8,"enhance":168.8},"4387":{"level":30,"house":450.4,"enhance":450.4},"4388":{"level":60,"house":788,"enhance":788},"4389":{"level":85,"house":985.6,"enhance":985.6},"4390":{"level":1,"house":112,"enhance":112},"4391":{"level":15,"house":112,"enhance":112},"4392":{"level":30,"house":563.2,"enhance":563.2},"4393":{"level":60,"house":1013.6,"enhance":1013.6},"4394":{"level":85,"house":1295.2,"enhance":1295.2},"4395":{"level":99,"house":2720,"enhance":2720},"4572":{"level":105,"house":928,"enhance":928},"4573":{"level":105,"house":736,"enhance":736},"4575":{"level":105,"house":1472,"enhance":1472},"4576":{"level":105,"house":736,"enhance":736},"4629":{"level":95,"house":506.4,"enhance":506.4},"4630":{"level":95,"house":675.2,"enhance":675.2},"4631":{"level":95,"house":956.8,"enhance":956.8},"4632":{"level":99,"house":1013.6,"enhance":1013.6},"4633":{"level":99,"house":2844,"enhance":2844},"4634":{"level":99,"house":1830.4,"enhance":1830.4},"4635":{"level":99,"house":1830.4,"enhance":1830.4},"4698":{"level":105,"house":1472,"enhance":1472},"4699":{"level":105,"house":1472,"enhance":1472},"4711":{"level":105,"house":1120,"enhance":1120},"4712":{"level":105,"house":1472,"enhance":1472},"4718":{"level":105,"house":450.4,"enhance":450.4},"4719":{"level":105,"house":736,"enhance":736},"4770":{"level":1,"house":168.8,"enhance":168.8},"4771":{"level":15,"house":168.8,"enhance":168.8},"4772":{"level":30,"house":619.2,"enhance":619.2},"4773":{"level":60,"house":1069.6,"enhance":1069.6},"4774":{"level":85,"house":1351.2,"enhance":1351.2},"4838":{"level":100,"house":1013.6,"enhance":1013.6},"4839":{"level":105,"house":1152,"enhance":1152},"4840":{"level":110,"house":1152,"enhance":1152},"4841":{"level":100,"house":2080,"enhance":2080},"4842":{"level":105,"house":2080,"enhance":2080},"4843":{"level":110,"house":2080,"enhance":2080},"4853":{"level":100,"house":1888,"enhance":1888},"4854":{"level":100,"house":4928,"enhance":4928},"4855":{"level":100,"house":3776,"enhance":3776},"4856":{"level":100,"house":1568,"enhance":1568},"4857":{"level":100,"house":2720,"enhance":2720},"4858":{"level":100,"house":675.2,"enhance":675.2},"4859":{"level":100,"house":1689.6,"enhance":1689.6},"4860":{"level":100,"house":1013.6,"enhance":1013.6},"4861":{"level":100,"house":576,"enhance":576},"4862":{"level":100,"house":768,"enhance":768},"4863":{"level":100,"house":1152,"enhance":1152},"4864":{"level":100,"house":3232,"enhance":3232},"4865":{"level":100,"house":2080,"enhance":2080},"4866":{"level":100,"house":1088,"enhance":1088},"4867":{"level":105,"house":1888,"enhance":1888},"4868":{"level":105,"house":4928,"enhance":4928},"4869":{"level":105,"house":3776,"enhance":3776},"4870":{"level":105,"house":1568,"enhance":1568},"4871":{"level":105,"house":2720,"enhance":2720},"4872":{"level":105,"house":768,"enhance":768},"4873":{"level":105,"house":1920,"enhance":1920},"4874":{"level":105,"house":1152,"enhance":1152},"4875":{"level":105,"house":576,"enhance":576},"4876":{"level":105,"house":768,"enhance":768},"4877":{"level":105,"house":1152,"enhance":1152},"4878":{"level":105,"house":3232,"enhance":3232},"4879":{"level":105,"house":2080,"enhance":2080},"4880":{"level":105,"house":1088,"enhance":1088},"4881":{"level":110,"house":1888,"enhance":1888},"4882":{"level":110,"house":4928,"enhance":4928},"4883":{"level":110,"house":3776,"enhance":3776},"4884":{"level":110,"house":1568,"enhance":1568},"4885":{"level":110,"house":2720,"enhance":2720},"4886":{"level":110,"house":768,"enhance":768},"4887":{"level":110,"house":1920,"enhance":1920},"4888":{"level":110,"house":1152,"enhance":1152},"4889":{"level":110,"house":576,"enhance":576},"4890":{"level":110,"house":768,"enhance":768},"4891":{"level":110,"house":1152,"enhance":1152},"4892":{"level":110,"house":3232,"enhance":3232},"4893":{"level":110,"house":2080,"enhance":2080},"4894":{"level":110,"house":1088,"enhance":1088},"4962":{"level":30,"house":84,"enhance":84},"4963":{"level":60,"house":152,"enhance":152},"4964":{"level":85,"house":193.6,"enhance":193.6},"4965":{"level":45,"house":85.6,"enhance":85.6},"4966":{"level":60,"house":116,"enhance":116},"4967":{"level":75,"house":147.2,"enhance":147.2},"4968":{"level":40,"house":48.8,"enhance":48.8},"4969":{"level":60,"house":122.4,"enhance":122.4},"4970":{"level":80,"house":134.4,"enhance":134.4},"4974":{"level":100,"house":3040,"enhance":3040},"4975":{"level":105,"house":3040,"enhance":3040},"4976":{"level":110,"house":3040,"enhance":3040}},"hp":{"stone":[[1,1],[2,1],[3,2],[4,3],[5,4],[6,5],[7,6],[8,7],[40,3],[41,3],[42,16],[43,28],[44,36],[81,8],[82,44],[83,79],[84,101],[86,8],[87,28],[88,50],[89,63],[91,8],[92,44],[93,79],[94,101],[110,4],[111,4],[112,22],[113,39],[114,50],[115,13],[116,13],[117,66],[118,118],[119,151],[120,8],[121,8],[122,44],[123,79],[124,101],[125,22],[126,22],[127,110],[128,198],[129,253],[130,17],[131,17],[132,88],[133,158],[134,202],[100,2],[180,3],[181,11],[182,15],[183,59],[184,11],[185,15],[186,59],[351,237],[352,147],[353,385],[354,295],[360,4],[361,4],[362,22],[363,39],[364,50],[365,8],[366,8],[367,44],[368,79],[369,101],[370,4],[371,4],[372,22],[373,39],[374,50],[375,4],[376,4],[377,22],[378,39],[379,50],[380,8],[381,8],[382,44],[383,79],[384,101],[385,8],[387,35],[388,61],[389,77],[390,8],[391,8],[392,44],[393,79],[394,101],[395,212],[572,72],[573,57],[575,115],[576,57],[698,115],[699,115],[711,87],[712,115],[719,57],[770,13],[771,13],[772,48],[773,83],[774,105],[853,147],[854,385],[855,295],[857,212],[867,147],[868,385],[869,295],[871,212],[881,147],[882,385],[883,295],[885,212],[974,237],[975,237],[976,237],[962,6],[963,11],[964,15],[1001,3],[2001,9],[3001,27],[4001,81],[1002,3],[2002,9],[3002,27],[4002,81],[1003,6],[2003,18],[3003,54],[4003,162],[1004,9],[2004,27],[3004,81],[4004,243],[1005,12],[2005,36],[3005,108],[4005,324],[1006,15],[2006,45],[3006,135],[4006,405],[1007,18],[2007,54],[3007,162],[4007,486],[1008,21],[2008,63],[3008,189],[4008,567],[1040,9],[2040,28],[3040,86],[4040,259],[1041,9],[2041,28],[3041,86],[4041,259],[1042,48],[2042,144],[3042,432],[4042,1296],[1043,86],[2043,259],[3043,777],[4043,2332],[1044,110],[2044,331],[3044,993],[4044,2980],[1080,26],[2080,79],[3080,237],[4080,712],[1081,26],[2081,79],[3081,237],[4081,712],[1082,132],[2082,396],[3082,1188],[4082,3564],[1083,237],[2083,712],[3083,2138],[4083,6415],[1084,303],[2084,910],[3084,2732],[4084,8197],[1085,19],[2085,59],[3085,178],[4085,534],[1086,26],[2086,79],[3086,237],[4086,712],[1087,85],[2087,257],[3087,772],[4087,2316],[1088,151],[2088,455],[3088,1366],[4088,4098],[1089,191],[2089,574],[3089,1722],[4089,5167],[1090,26],[2090,79],[3090,237],[4090,712],[1091,26],[2091,79],[3091,237],[4091,712],[1092,132],[2092,396],[3092,1188],[4092,3564],[1093,237],[2093,712],[3093,2138],[4093,6415],[1094,303],[2094,910],[3094,2732],[4094,8197],[1110,13],[2110,39],[3110,118],[4110,356],[1111,13],[2111,39],[3111,118],[4111,356],[1112,66],[2112,198],[3112,594],[4112,1782],[1113,118],[2113,356],[3113,1069],[4113,3207],[1114,151],[2114,455],[3114,1366],[4114,4098],[1115,39],[2115,118],[3115,356],[4115,1069],[1116,39],[2116,118],[3116,356],[4116,1069],[1117,198],[2117,594],[3117,1782],[4117,5346],[1118,356],[2118,1069],[3118,3207],[4118,9622],[1119,455],[2119,1366],[3119,4098],[4119,12295],[1120,26],[2120,79],[3120,237],[4120,712],[1121,26],[2121,79],[3121,237],[4121,712],[1122,132],[2122,396],[3122,1188],[4122,3564],[1123,237],[2123,712],[3123,2138],[4123,6415],[1124,303],[2124,910],[3124,2732],[4124,8197],[1125,66],[2125,198],[3125,594],[4125,1782],[1126,66],[2126,198],[3126,594],[4126,1782],[1127,330],[2127,990],[3127,2970],[4127,8910],[1128,594],[2128,1782],[3128,5346],[4128,16038],[1129,759],[2129,2277],[3129,6831],[4129,20493],[1130,52],[2130,158],[3130,475],[4130,1425],[1131,52],[2131,158],[3131,475],[4131,1425],[1132,264],[2132,792],[3132,2376],[4132,7128],[1133,475],[2133,1425],[3133,4276],[4133,12830],[1134,607],[2134,1821],[3134,5464],[4134,16394],[1100,6],[2100,18],[3100,54],[4100,162],[1180,9],[2180,28],[3180,86],[4180,259],[1181,33],[2181,99],[3181,297],[4181,891],[1182,46],[2182,138],[3182,415],[4182,1247],[1183,178],[2183,534],[3183,1603],[4183,4811],[1184,33],[2184,99],[3184,297],[4184,891],[1185,46],[2185,138],[3185,415],[4185,1247],[1186,178],[2186,534],[3186,1603],[4186,4811],[1351,712],[2351,2137],[3351,6412],[4351,19237],[1352,442],[2352,1327],[3352,3982],[4352,11947],[1353,1155],[2353,3465],[3353,10395],[4353,31185],[1354,885],[2354,2655],[3354,7965],[4354,23895],[1360,13],[2360,39],[3360,118],[4360,356],[1361,13],[2361,39],[3361,118],[4361,356],[1362,66],[2362,198],[3362,594],[4362,1782],[1363,118],[2363,356],[3363,1069],[4363,3207],[1364,151],[2364,455],[3364,1366],[4364,4098],[1365,26],[2365,79],[3365,237],[4365,712],[1366,26],[2366,79],[3366,237],[4366,712],[1367,132],[2367,396],[3367,1188],[4367,3564],[1368,237],[2368,712],[3368,2138],[4368,6415],[1369,303],[2369,910],[3369,2732],[4369,8197],[1370,13],[2370,39],[3370,118],[4370,356],[1371,13],[2371,39],[3371,118],[4371,356],[1372,66],[2372,198],[3372,594],[4372,1782],[1373,118],[2373,356],[3373,1069],[4373,3207],[1374,151],[2374,455],[3374,1366],[4374,4098],[1375,13],[2375,39],[3375,118],[4375,356],[1376,13],[2376,39],[3376,118],[4376,356],[1377,66],[2377,198],[3377,594],[4377,1782],[1378,118],[2378,356],[3378,1069],[4378,3207],[1379,151],[2379,455],[3379,1366],[4379,4098],[1380,26],[2380,79],[3380,237],[4380,712],[1381,26],[2381,79],[3381,237],[4381,712],[1382,132],[2382,396],[3382,1188],[4382,3564],[1383,237],[2383,712],[3383,2138],[4383,6415],[1384,303],[2384,910],[3384,2732],[4384,8197],[1385,26],[2385,79],[3385,237],[4385,712],[1387,105],[2387,316],[3387,950],[4387,2851],[1388,184],[2388,554],[3388,1663],[4388,4989],[1389,231],[2389,693],[3389,2079],[4389,6237],[1390,26],[2390,79],[3390,237],[4390,712],[1391,26],[2391,79],[3391,237],[4391,712],[1392,132],[2392,396],[3392,1188],[4392,3564],[1393,237],[2393,712],[3393,2138],[4393,6415],[1394,303],[2394,910],[3394,2732],[4394,8197],[1395,637],[2395,1912],[3395,5737],[4395,17212],[1572,217],[2572,652],[3572,1957],[4572,5872],[1573,172],[2573,517],[3573,1552],[4573,4657],[1575,345],[2575,1035],[3575,3105],[4575,9315],[1576,172],[2576,517],[3576,1552],[4576,4657],[1698,345],[2698,1035],[3698,3105],[4698,9315],[1699,345],[2699,1035],[3699,3105],[4699,9315],[1711,262],[2711,787],[3711,2362],[4711,7087],[1712,345],[2712,1035],[3712,3105],[4712,9315],[1719,172],[2719,517],[3719,1552],[4719,4657],[1770,39],[2770,118],[3770,356],[4770,1069],[1771,39],[2771,118],[3771,356],[4771,1069],[1772,145],[2772,435],[3772,1306],[4772,3920],[1773,250],[2773,752],[3773,2257],[4773,6771],[1774,316],[2774,950],[3774,2851],[4774,8553],[1853,442],[2853,1327],[3853,3982],[4853,11947],[1854,1155],[2854,3465],[3854,10395],[4854,31185],[1855,885],[2855,2655],[3855,7965],[4855,23895],[1857,637],[2857,1912],[3857,5737],[4857,17212],[1867,442],[2867,1327],[3867,3982],[4867,11947],[1868,1155],[2868,3465],[3868,10395],[4868,31185],[1869,885],[2869,2655],[3869,7965],[4869,23895],[1871,637],[2871,1912],[3871,5737],[4871,17212],[1881,442],[2881,1327],[3881,3982],[4881,11947],[1882,1155],[2882,3465],[3882,10395],[4882,31185],[1883,885],[2883,2655],[3883,7965],[4883,23895],[1885,637],[2885,1912],[3885,5737],[4885,17212],[1974,712],[2974,2137],[3974,6412],[4974,19237],[1975,712],[2975,2137],[3975,6412],[4975,19237],[1976,712],[2976,2137],[3976,6412],[4976,19237],[1962,19],[2962,59],[3962,178],[4962,534],[1963,35],[2963,106],[3963,320],[4963,962],[1964,45],[2964,136],[3964,409],[4964,1229]],"wood":[[10,1],[11,2],[12,3],[13,4],[14,5],[15,6],[140,1],[141,3],[142,4],[143,6],[144,8],[145,9],[146,3],[147,6],[148,9],[149,12],[150,16],[151,19],[152,3],[153,6],[154,9],[155,12],[156,16],[157,19],[386,13],[630,52],[862,60],[876,60],[890,60],[965,6],[966,9],[967,11],[1010,3],[2010,9],[3010,27],[4010,81],[1011,6],[2011,18],[3011,54],[4011,162],[1012,9],[2012,27],[3012,81],[4012,243],[1013,12],[2013,36],[3013,108],[4013,324],[1014,15],[2014,45],[3014,135],[4014,405],[1015,18],[2015,54],[3015,162],[4015,486],[1140,4],[2140,14],[3140,43],[4140,129],[1141,9],[2141,28],[3141,86],[4141,259],[1142,14],[2142,43],[3142,129],[4142,388],[1143,19],[2143,57],[3143,172],[4143,518],[1144,24],[2144,72],[3144,216],[4144,648],[1145,28],[2145,86],[3145,259],[4145,777],[1146,9],[2146,28],[3146,86],[4146,259],[1147,19],[2147,57],[3147,172],[4147,518],[1148,28],[2148,86],[3148,259],[4148,777],[1149,38],[2149,115],[3149,345],[4149,1036],[1150,48],[2150,144],[3150,432],[4150,1296],[1151,57],[2151,172],[3151,518],[4151,1555],[1152,9],[2152,28],[3152,86],[4152,259],[1153,19],[2153,57],[3153,172],[4153,518],[1154,28],[2154,86],[3154,259],[4154,777],[1155,38],[2155,115],[3155,345],[4155,1036],[1156,48],[2156,144],[3156,432],[4156,1296],[1157,57],[2157,172],[3157,518],[4157,1555],[1386,39],[2386,118],[3386,356],[4386,1069],[1630,158],[2630,475],[3630,1425],[4630,4276],[1862,180],[2862,540],[3862,1620],[4862,4860],[1876,180],[2876,540],[3876,1620],[4876,4860],[1890,180],[2890,540],[3890,1620],[4890,4860],[1965,20],[2965,60],[3965,181],[4965,544],[1966,27],[2966,82],[3966,246],[4966,738],[1967,34],[2967,103],[3967,311],[4967,933]],"fish":[[20,1],[21,2],[22,3],[23,4],[24,5],[25,6],[26,7],[27,8],[61,3],[62,4],[63,6],[64,8],[65,9],[66,11],[67,12],[1020,3],[2020,9],[3020,27],[4020,81],[1021,6],[2021,18],[3021,54],[4021,162],[1022,9],[2022,27],[3022,81],[4022,243],[1023,12],[2023,36],[3023,108],[4023,324],[1024,15],[2024,45],[3024,135],[4024,405],[1025,18],[2025,54],[3025,162],[4025,486],[1026,21],[2026,63],[3026,189],[4026,567],[1027,24],[2027,72],[3027,216],[4027,648],[1060,4],[2060,14],[3060,43],[4060,129],[1061,9],[2061,28],[3061,86],[4061,259],[1062,14],[2062,43],[3062,129],[4062,388],[1063,19],[2063,57],[3063,172],[4063,518],[1064,24],[2064,72],[3064,216],[4064,648],[1065,28],[2065,86],[3065,259],[4065,777],[1066,33],[2066,100],[3066,302],[4066,907],[1067,38],[2067,115],[3067,345],[4067,1036]],"crop":[[163,6],[164,7],[165,9],[170,1],[171,3],[172,4],[173,6],[174,7],[175,9],[191,5],[192,8],[193,2],[194,5],[195,8],[220,4],[221,14],[222,20],[223,32],[226,16],[227,22],[1163,18],[2163,54],[3163,162],[4163,486],[1164,21],[2164,63],[3164,189],[4164,567],[1165,27],[2165,81],[3165,243],[4165,729],[1170,3],[2170,9],[3170,27],[4170,81],[1171,9],[2171,27],[3171,81],[4171,243],[1172,12],[2172,36],[3172,108],[4172,324],[1173,18],[2173,54],[3173,162],[4173,486],[1174,21],[2174,63],[3174,189],[4174,567],[1175,27],[2175,81],[3175,243],[4175,729],[1191,15],[2191,45],[3191,135],[4191,405],[1192,24],[2192,72],[3192,216],[4192,648],[1193,6],[2193,18],[3193,54],[4193,162],[1194,15],[2194,45],[3194,135],[4194,405],[1195,24],[2195,72],[3195,216],[4195,648],[1220,14],[2220,43],[3220,129],[4220,388],[1221,43],[2221,129],[3221,388],[4221,1166],[1222,62],[2222,187],[3222,561],[4222,1684],[1223,96],[2223,288],[3223,864],[4223,2592],[1226,48],[2226,144],[3226,432],[4226,1296],[1227,67],[2227,201],[3227,604],[4227,1814]],"hide":[[224,28],[225,8],[240,1],[241,2],[242,3],[243,4],[244,5],[245,6],[246,7],[247,8],[248,9],[249,10],[250,11],[251,12],[252,13],[260,3],[261,8],[262,4],[263,6],[264,16],[265,9],[266,9],[267,24],[268,14],[269,19],[270,48],[271,28],[272,25],[273,64],[274,38],[300,1],[301,3],[302,5],[303,7],[304,3],[305,8],[306,4],[307,9],[308,24],[309,14],[310,16],[311,40],[312,24],[313,22],[314,56],[315,33],[323,6],[324,6],[325,9],[326,12],[327,25],[329,4],[330,9],[331,14],[332,25],[333,33],[334,4],[335,17],[336,32],[337,56],[338,28],[339,72],[340,43],[341,38],[342,96],[343,57],[344,40],[345,108],[346,68],[347,38],[348,57],[349,68],[350,122],[718,35],[850,10],[851,176],[895,15],[896,176],[898,25],[899,192],[915,44],[916,44],[917,48],[629,39],[631,74],[632,79],[633,222],[634,143],[635,143],[856,122],[858,52],[859,132],[860,79],[861,45],[863,90],[864,252],[865,162],[866,85],[870,122],[872,60],[873,150],[874,90],[875,45],[877,90],[878,252],[879,162],[880,85],[884,122],[886,60],[887,150],[888,90],[889,45],[891,90],[892,252],[893,162],[894,85],[838,79],[839,90],[840,90],[841,162],[842,162],[843,162],[968,3],[969,9],[970,10],[1224,86],[2224,259],[3224,777],[4224,2332],[1225,24],[2225,72],[3225,216],[4225,648],[1240,3],[2240,9],[3240,27],[4240,81],[1241,6],[2241,18],[3241,54],[4241,162],[1242,9],[2242,27],[3242,81],[4242,243],[1243,12],[2243,36],[3243,108],[4243,324],[1244,15],[2244,45],[3244,135],[4244,405],[1245,18],[2245,54],[3245,162],[4245,486],[1246,21],[2246,63],[3246,189],[4246,567],[1247,24],[2247,72],[3247,216],[4247,648],[1248,27],[2248,81],[3248,243],[4248,729],[1249,30],[2249,90],[3249,270],[4249,810],[1250,33],[2250,99],[3250,297],[4250,891],[1251,36],[2251,108],[3251,324],[4251,972],[1252,39],[2252,117],[3252,351],[4252,1053],[1260,9],[2260,28],[3260,86],[4260,259],[1261,24],[2261,72],[3261,216],[4261,648],[1262,14],[2262,43],[3262,129],[4262,388],[1263,19],[2263,57],[3263,172],[4263,518],[1264,48],[2264,144],[3264,432],[4264,1296],[1265,28],[2265,86],[3265,259],[4265,777],[1266,28],[2266,86],[3266,259],[4266,777],[1267,72],[2267,216],[3267,648],[4267,1944],[1268,43],[2268,129],[3268,388],[4268,1166],[1269,57],[2269,172],[3269,518],[4269,1555],[1270,144],[2270,432],[3270,1296],[4270,3888],[1271,86],[2271,259],[3271,777],[4271,2332],[1272,76],[2272,230],[3272,691],[4272,2073],[1273,192],[2273,576],[3273,1728],[4273,5184],[1274,115],[2274,345],[3274,1036],[4274,3110],[1300,3],[2300,9],[3300,27],[4300,81],[1301,9],[2301,27],[3301,81],[4301,243],[1302,15],[2302,45],[3302,135],[4302,405],[1303,21],[2303,63],[3303,189],[4303,567],[1304,9],[2304,28],[3304,86],[4304,259],[1305,24],[2305,72],[3305,216],[4305,648],[1306,14],[2306,43],[3306,129],[4306,388],[1307,28],[2307,86],[3307,259],[4307,777],[1308,72],[2308,216],[3308,648],[4308,1944],[1309,43],[2309,129],[3309,388],[4309,1166],[1310,48],[2310,144],[3310,432],[4310,1296],[1311,120],[2311,360],[3311,1080],[4311,3240],[1312,72],[2312,216],[3312,648],[4312,1944],[1313,67],[2313,201],[3313,604],[4313,1814],[1314,168],[2314,504],[3314,1512],[4314,4536],[1315,100],[2315,302],[3315,907],[4315,2721],[1323,19],[2323,57],[3323,172],[4323,518],[1324,19],[2324,57],[3324,172],[4324,518],[1325,28],[2325,86],[3325,259],[4325,777],[1326,38],[2326,115],[3326,345],[4326,1036],[1327,76],[2327,230],[3327,691],[4327,2073],[1329,14],[2329,43],[3329,129],[4329,388],[1330,28],[2330,86],[3330,259],[4330,777],[1331,43],[2331,129],[3331,388],[4331,1166],[1332,76],[2332,230],[3332,691],[4332,2073],[1333,100],[2333,302],[3333,907],[4333,2721],[1334,14],[2334,43],[3334,129],[4334,388],[1335,52],[2335,158],[3335,475],[4335,1425],[1336,96],[2336,288],[3336,864],[4336,2592],[1337,168],[2337,504],[3337,1512],[4337,4536],[1338,86],[2338,259],[3338,777],[4338,2332],[1339,216],[2339,648],[3339,1944],[4339,5832],[1340,129],[2340,388],[3340,1166],[4340,3499],[1341,115],[2341,345],[3341,1036],[4341,3110],[1342,288],[2342,864],[3342,2592],[4342,7776],[1343,172],[2343,518],[3343,1555],[4343,4665],[1344,120],[2344,360],[3344,1080],[4344,3240],[1345,326],[2345,979],[3345,2937],[4345,8812],[1346,206],[2346,619],[3346,1857],[4346,5572],[1347,115],[2347,345],[3347,1036],[4347,3110],[1348,172],[2348,518],[3348,1555],[4348,4665],[1349,206],[2349,619],[3349,1857],[4349,5572],[1350,367],[2350,1102],[3350,3307],[4350,9922],[1718,105],[2718,316],[3718,950],[4718,2851],[1629,118],[2629,356],[3629,1069],[4629,3207],[1631,224],[2631,673],[3631,2019],[4631,6058],[1632,237],[2632,712],[3632,2138],[4632,6415],[1633,666],[2633,1999],[3633,5999],[4633,17998],[1634,429],[2634,1287],[3634,3861],[4634,11583],[1635,429],[2635,1287],[3635,3861],[4635,11583],[1856,367],[2856,1102],[3856,3307],[4856,9922],[1858,158],[2858,475],[3858,1425],[4858,4276],[1859,396],[2859,1188],[3859,3564],[4859,10692],[1860,237],[2860,712],[3860,2138],[4860,6415],[1861,135],[2861,405],[3861,1215],[4861,3645],[1863,270],[2863,810],[3863,2430],[4863,7290],[1864,757],[2864,2272],[3864,6817],[4864,20452],[1865,487],[2865,1462],[3865,4387],[4865,13162],[1866,255],[2866,765],[3866,2295],[4866,6885],[1870,367],[2870,1102],[3870,3307],[4870,9922],[1872,180],[2872,540],[3872,1620],[4872,4860],[1873,450],[2873,1350],[3873,4050],[4873,12150],[1874,270],[2874,810],[3874,2430],[4874,7290],[1875,135],[2875,405],[3875,1215],[4875,3645],[1877,270],[2877,810],[3877,2430],[4877,7290],[1878,757],[2878,2272],[3878,6817],[4878,20452],[1879,487],[2879,1462],[3879,4387],[4879,13162],[1880,255],[2880,765],[3880,2295],[4880,6885],[1884,367],[2884,1102],[3884,3307],[4884,9922],[1886,180],[2886,540],[3886,1620],[4886,4860],[1887,450],[2887,1350],[3887,4050],[4887,12150],[1888,270],[2888,810],[3888,2430],[4888,7290],[1889,135],[2889,405],[3889,1215],[4889,3645],[1891,270],[2891,810],[3891,2430],[4891,7290],[1892,757],[2892,2272],[3892,6817],[4892,20452],[1893,487],[2893,1462],[3893,4387],[4893,13162],[1894,255],[2894,765],[3894,2295],[4894,6885],[1838,237],[2838,712],[3838,2138],[4838,6415],[1839,270],[2839,810],[3839,2430],[4839,7290],[1840,270],[2840,810],[3840,2430],[4840,7290],[1841,487],[2841,1462],[3841,4387],[4841,13162],[1842,487],[2842,1462],[3842,4387],[4842,13162],[1843,487],[2843,1462],[3843,4387],[4843,13162],[1968,11],[2968,34],[3968,103],[4968,311],[1969,28],[2969,86],[3969,259],[4969,777],[1970,31],[2970,95],[3970,285],[4970,855]]},"vendor":{"1":1,"2":1,"3":4,"4":16,"5":22,"6":56,"7":152,"8":360,"10":1,"11":6,"12":18,"13":40,"14":96,"15":240,"20":1,"21":3,"22":10,"23":19,"24":36,"25":70,"26":132,"27":312,"40":4,"41":8,"42":62,"43":264,"44":610,"60":3,"61":6,"62":17,"63":32,"64":60,"65":116,"66":220,"67":512,"80":11,"81":21,"82":138,"83":574,"84":1384,"85":8,"86":18,"87":94,"88":406,"89":1013,"90":11,"91":21,"92":138,"93":574,"94":1384,"100":1000,"110":6,"111":12,"112":76,"113":310,"114":773,"115":16,"116":30,"117":200,"118":838,"119":1995,"120":11,"121":21,"122":138,"123":574,"124":1384,"125":26,"126":48,"127":325,"128":1366,"129":3216,"130":21,"131":39,"132":263,"133":1102,"134":2606,"140":3,"141":10,"142":31,"143":63,"144":142,"145":328,"146":4,"147":16,"148":49,"149":103,"150":238,"151":568,"152":4,"153":16,"154":49,"155":103,"156":238,"157":568,"160":1,"161":2,"162":5,"163":12,"164":24,"165":44,"170":2,"171":8,"172":22,"173":48,"174":104,"175":208,"180":1002,"181":1025,"182":1081,"183":2702,"184":1031,"185":1096,"186":2777,"190":2,"191":16,"192":88,"193":7,"194":44,"195":208,"200":1,"201":600,"202":1600,"203":4800,"204":16000,"205":48000,"206":140000,"207":288000,"208":600,"209":100000,"210":400000,"211":1600000,"212":6000000,"213":6000,"214":12000,"215":20000,"216":48000,"217":100000,"218":200000,"220":11,"221":108,"222":334,"223":657,"224":841,"225":38,"226":154,"227":482,"240":2,"241":4,"242":24,"243":48,"244":80,"245":200,"246":280,"247":480,"248":320,"249":400,"250":600,"251":800,"252":1200,"260":6,"261":12,"262":8,"263":13,"264":28,"265":18,"266":61,"267":133,"268":85,"269":446,"270":1046,"271":646,"272":1122,"273":2562,"274":1602,"293":4,"300":4,"301":28,"302":104,"303":360,"304":11,"305":26,"306":16,"307":66,"308":150,"309":94,"310":238,"311":550,"312":342,"313":808,"314":1888,"315":1168,"323":30,"324":1600,"325":4800,"326":16000,"327":140000,"328":4000,"329":7,"330":19,"331":79,"332":486,"333":1218,"334":16,"335":99,"336":422,"337":1728,"338":873,"339":1833,"340":1193,"341":1860,"342":4260,"343":2660,"344":1520,"345":3800,"346":2480,"347":1113,"348":2340,"349":2480,"350":4492,"351":4492,"352":2681,"353":6914,"354":5103,"355":8000,"356":8000,"357":10237,"358":10237,"359":4,"360":6,"361":12,"362":76,"363":310,"364":773,"365":11,"366":21,"367":138,"368":574,"369":1384,"370":6,"371":12,"372":76,"373":310,"374":773,"375":6,"376":12,"377":76,"378":310,"379":773,"380":11,"381":21,"382":138,"383":574,"384":1384,"385":9,"386":24,"387":112,"388":502,"389":1253,"390":11,"391":21,"392":138,"393":574,"394":1384,"395":5081,"396":10,"397":10,"572":1317,"573":1005,"575":1799,"576":1005,"629":1128,"630":1368,"631":1768,"632":2120,"633":5600,"634":3680,"635":3680,"688":800,"689":800,"697":800,"698":1799,"699":1799,"711":1629,"712":1799,"714":800,"718":182000,"719":1005,"720":800,"721":800,"722":800,"723":800,"724":800,"725":800,"726":800,"727":800,"728":800,"729":800,"731":8,"732":8,"733":8,"734":8,"735":8,"736":1000,"737":1000,"738":1000,"739":1000,"740":1000,"760":10,"762":10,"764":1,"770":1013,"771":1023,"772":1140,"773":1576,"774":2386,"775":1,"778":1,"779":1,"850":20000,"851":600000,"895":25000,"896":750000,"898":70000,"899":2100000,"912":10000,"913":30000,"914":50000,"915":150000,"916":187500,"917":525000,"962":20,"963":84,"964":199,"965":86,"966":158,"967":392,"968":330,"969":544,"970":672,"971":1000,"972":1000,"973":1000,"991":10,"992":150000,"996":1000,"997":10,"undefined":10237}};

  // ================= 精通规则 =================
  const TIERS = [1, 10, 100, 1000, 10000, 100000, 1000000, 10000000];
  const TIER_PTS = [1, 1, 3, 10, 35, 120, 420, 1500];
  const RARITY_MULT = [1, 3, 10, 30, 100];
  const RARITY_NAMES = ['普通', '罕见', '稀有', '史诗', '传说'];
  const RARITY_COLORS = ['#a89a88', '#7bc47f', '#7fa8e0', '#c08ae0', '#e08a30'];
  const MARKET_TAX = 0.03;

  // ================= 工具函数 =================
  const baseId = (id) => { const r = id % 10000; return r >= 1000 ? r % 1000 : r; };
  const rarityOf = (id) => { const r = id % 10000; return r >= 1000 ? Math.floor(r / 1000) : 0; };

  function fmt(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    const a = Math.abs(n);
    if (a >= 1e9) return (n / 1e9).toFixed(a >= 1e10 ? 1 : 2) + 'B';
    if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M';
    if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K';
    return Math.round(n).toLocaleString('en-GB');
  }
  const fmtInt = (n) => (n === null || n === undefined || !isFinite(n) ? '—' : Math.round(n).toLocaleString('en-GB'));
  /** 带符号，用于差额 */
  const fmtSigned = (n) => {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    if (Math.round(n) === 0) return '±0';
    return (n > 0 ? '+' : '−') + fmt(Math.abs(n));
  };

  function itemName(id) {
    const e = DATA.names[baseId(id)];
    const r = RARITY_NAMES[rarityOf(id)];
    if (!e) return '#' + id;
    return (rarityOf(id) > 0 ? r + ' ' : '') + e[1];
  }
  const shortName = (id) => {
    const e = DATA.names[baseId(id)];
    return e ? e[1] : '#' + id;
  };

  // ---------- 价格 ----------
  // 只使用实时行情；未拉到之前为空，不使用任何内嵌旧价格
  let priceIdx = {};                      // id -> [lowestSell, highestBuy, avg7d, vol7d]
  let priceTime = null;
  function pSell(id) { const p = priceIdx[id]; return p ? p[0] : null; }
  function pBuy(id) { const p = priceIdx[id]; return p ? p[1] : null; }

  // ---------- 商人（vendor） ----------
  // 游戏的第五种变现途径，之前完全被忽略。
  //   规则（逆向自游戏客户端）：Wg(e) = max(1, floor(value × 0.4))
  //   - 免税、即时成交、无需等买家
  //   - 只看「基础品质、无强化」的 value —— 稀有度与强化都不影响商人价
  //   - 食物/药剂、首领掉落、副本材料、耳环、烟花、创始人道具不可卖
  //   - value <= 0 的物品不可卖
  // DATA.vendor 只收录「可售且价 > 0」的 baseId -> 商人单价。
  function vendorPrice(id) {
    const w = DATA.vendor ? DATA.vendor[baseId(id)] : undefined;
    return w === undefined ? null : w;
  }

  // ---------- 精通 ----------
  // 精通只统计「自己采集或制作产出」的累计数量（游戏 collections 字段），
  // 仓库库存无论卖、做、炼金都不会加精通 —— 精通只能靠亲手产出。
  function tierIdx(count) { let a = -1; for (let i = 0; i < TIERS.length; i++) if (count >= TIERS[i]) a = i; return a; }
  function ptsAt(idx, rar) { const p = TIER_PTS[idx]; return p === undefined ? 0 : p * RARITY_MULT[rar]; }
  function totalPts(count, rar) { const a = tierIdx(count); let s = 0; for (let n = 0; n <= a; n++) s += ptsAt(n, rar); return s; }
  /** 下一档：target 目标产出数量，remaining 还需产出多少，gain 达成后新增精通点 */
  function nextGoal(count, rar) {
    const a = tierIdx(count);
    if (a + 1 >= TIERS.length) return null;
    return { target: TIERS[a + 1], remaining: TIERS[a + 1] - count, gain: ptsAt(a + 1, rar) };
  }

  // 不给精通的物品（对齐游戏 vlo()/Kn() 排除规则）：
  // 货币、精华、礼盒、宠物与宠物蛋、烟花、技能首领道具、特定粉尘等
  const NO_MASTERY = new Set([
    200, 208, 212, 328, 359, 427, 761, 762, 775, 776, 777, 778, 779, 991, 997,
    971, 972, 973, 996, 980, 981, 982, 983, 984, 985, 986, 987, 988, 989, 990,
    280, 281, 282, 283, 284, 285, 286, 287, 288, 289, 290, 291, 292,
    316, 317, 318, 319, 320, 321, 322, 398, 399, 400, 401, 402, 403, 404, 405,
    406, 407, 408, 409, 410, 574, 710, 717, 852, 897, 900
  ]);
  const noMastery = (id) => NO_MASTERY.has(baseId(id));

  // ================= 角色状态 =================
  // 每次实时读取，不缓存引用：游戏会在进入角色后替换 session.state
  function getState() {
    const tries = [];
    try { if (typeof unsafeWindow !== 'undefined') tries.push(unsafeWindow); } catch (e) { /* ignore */ }
    tries.push(window);
    for (const w of tries) {
      try {
        const s = w && w.deepvein && w.deepvein.session && w.deepvein.session.state;
        if (s && s.bank) return s;
      } catch (e) { /* ignore */ }
    }
    return null;
  }

  function stockOf(id, st) {
    let n = 0;
    if (st) {
      n += (st.bank && st.bank[id]) || 0;
      // pack 是 [{itemId, qty}] 数组
      if (Array.isArray(st.pack)) {
        for (const p of st.pack) if (p && p.itemId === id) n += p.qty || 0;
      } else if (st.pack && st.pack[id]) {
        n += st.pack[id];
      }
      if (Array.isArray(st.overflow)) {
        for (const p of st.overflow) if (p && p.itemId === id) n += p.qty || 0;
      } else if (st.overflow && st.overflow[id]) {
        n += st.overflow[id];
      }
    }
    return n;
  }
  const collectionOf = (id, st) => (st && st.collections && st.collections[id]) || 0;

  // ================= 折算单价 =================

  /** 某类别 1 点家园点数的最低金币成本 */
  const hpCostCache = {};
  function housePointCost(fam) {
    if (hpCostCache[fam] !== undefined) return hpCostCache[fam];
    let best = Infinity;
    for (const [iid, pts] of DATA.hp[fam]) {
      const ask = pSell(iid);
      if (!ask || ask <= 0 || !pts) continue;
      const c = ask / pts;
      if (c < best) best = c;
    }
    // 家园精华可抵任一类别的 1 点
    const ess = pSell(779);
    if (ess && ess > 0 && ess < best) best = ess;
    const ok = isFinite(best);
    hpCostCache[fam] = ok ? best : 0;
    return hpCostCache[fam];
  }

  /** 精华价值：优先用市场卖价；无价时按配方反推成本 */
  const essValCache = {};
  function essenceValue(eid) {
    if (essValCache[eid] !== undefined) return essValCache[eid];
    let v = pSell(eid);
    if (!v || v <= 0) {
      // 反推：用能产出该精华的最便宜原料成本
      let best = Infinity;
      for (const [iid, d] of Object.entries(DATA.dissolve)) {
        const y = eid === 779 ? d.house : eid === 778 ? d.boss : eid === 764 ? d['enhance'] : null;
        if (!y) continue;
        const c = pSell(Number(iid));
        if (!c || c <= 0) continue;
        const per = c / y;
        if (per < best) best = per;
      }
      v = isFinite(best) ? best : 0;
    }
    essValCache[eid] = v;
    return v;
  }

  /**
   * 精通点估值（金币/点）—— 精通层能与其它层统一排序的前提。
   * 默认口径：全游戏「每点精通的最低原料金币成本」（首档：产 1 件 = 1×品质倍率 点）。
   *   含义：如果你手上已经有一个精通点，相当于省下了这么多金币 —— 这是点的机会价值下界。
   * 可通过篡改猴菜单手动覆盖（GM_setValue('dvi_mpv')）。
   */
  const MPV_KEY = 'dvi_mpv';
  let mpvAuto = null;
  function masteryPointValue() {
    try {
      const ov = typeof GM_getValue === 'function' ? GM_getValue(MPV_KEY, null) : null;
      const n = Number(ov);
      if (ov !== null && ov !== undefined && ov !== '' && isFinite(n) && n > 0) return { value: n, custom: true };
    } catch (e) { /* ignore */ }
    if (mpvAuto !== null) return { value: mpvAuto, custom: false };
    let best = Infinity;
    for (const [oid, r] of Object.entries(DATA.craft)) {
      const oidN = Number(oid);
      if (noMastery(oidN)) continue;
      let c = 0, ok = true;
      for (const [iid, iq] of r.inputs) {
        const a = pSell(iid);
        if (!a || a <= 0) { ok = false; break; }
        c += a * iq;
      }
      if (!ok) continue;
      const pts = (r.qty || 1) * RARITY_MULT[rarityOf(oidN)];
      if (pts <= 0) continue;
      const per = c / pts;
      if (per < best) best = per;
    }
    mpvAuto = isFinite(best) ? best : 0;
    return { value: mpvAuto, custom: false };
  }

  // ================= 终端价值（派生链的终点） =================
  // 一个物品的「终端价值」= 它最终能换到多少金币，取以下几项的最大值：
  //   1. 即卖（最高求购，扣 3% 税）
  //   2. 挂单（最低卖价，扣 3% 税）
  //   3. 卖商人（免税即时，价值 × 0.4）
  //   4. 炼金溶解成精华（按精华市价）
  //   5. 交家园换点数（按该类别每点最低成本）
  // 大量装备/钥匙没有市场价，全靠 3/4/5 获得价值 —— 这正是派生链的意义。
  const termCache = {};
  const usesCache = {};
  const FAM_NAMES = { stone: '石', wood: '木', fish: '鱼', crop: '作物', hide: '皮革' };
  const ESS = { house: ['家园精华', 779], boss: ['首领精华', 778], enhance: ['强化精华', 764] };

  function terminalValue(id) {
    return terminalValueEx(id, null);
  }

  /**
   * 终端价值，可排除某一类出路。
   * excludeAlchemy=true 时不考虑「溶解成精华」—— 炼金界面对比盈亏必须用这个口径，
   * 否则会拿「溶解成强化精华」当「不溶解的机会成本」，变成自己减自己（青铜剑就是这个 bug）。
   */
  function terminalValueEx(id, excludeAlchemy) {
    const key = id + (excludeAlchemy ? '|noAlch' : '');
    if (termCache[key] !== undefined) return termCache[key];
    let best = 0, how = null;

    const buy = pBuy(id), sell = pSell(id);
    if (buy && buy > 0) {
      const v = buy * (1 - MARKET_TAX);
      if (v > best) { best = v; how = { kind: 'instant', label: '即卖', unit: v }; }
    }
    if (sell && sell > 0) {
      const v = sell * (1 - MARKET_TAX);
      if (v > best) { best = v; how = { kind: 'list', label: '挂单', unit: v }; }
    }
    const vw = vendorPrice(id);
    if (vw && vw > 0) {
      if (vw > best) { best = vw; how = { kind: 'vendor', label: '卖商人', unit: vw }; }
    }
    const dis = DATA.dissolve[id];
    if (dis && !excludeAlchemy) {
      for (const k of ['house', 'boss', 'enhance']) {
        const y = dis[k];
        if (!y) continue;
        const v = y * essenceValue(ESS[k][1]);
        if (v > best) { best = v; how = { kind: 'alchemy', label: '炼金→' + ESS[k][0], unit: v }; }
      }
    }
    for (const fam of Object.keys(DATA.hp)) {
      for (const [iid, pts] of DATA.hp[fam]) {
        if (iid !== id) continue;
        const v = pts * housePointCost(fam);
        if (v > best) { best = v; how = { kind: 'house', label: '家园·' + (FAM_NAMES[fam] || fam), unit: v }; }
      }
    }
    termCache[key] = best > 0 ? { value: best, how } : null;
    return termCache[key];
  }

  /** 把 id 当原料的配方列表 */
  function recipesUsing(id) {
    if (usesCache[id]) return usesCache[id];
    const list = [];
    for (const [oid, r] of Object.entries(DATA.craft)) {
      const u = r.inputs.find((i) => i[0] === id);
      if (u) list.push({ oid: Number(oid), r, usePer: u[1] });
    }
    usesCache[id] = list;
    return list;
  }

  const SKILL_NAMES = { smithing: '锻造', fletching: '制箭', crafting: '制作', cooking: '烹饪', herblore: '炼药', alchemy: '炼金' };
  const skillName = (s) => SKILL_NAMES[s] || s;

  // ================= 各层方案 =================
  // 统一字段：
  //   layer   所属层
  //   title   行为名
  //   value   每件本物品净换回的金币（统一口径，可为负）
  //   detail  说明
  //   blocked 不可执行的原因（null = 可执行）
  //   note    折算前提缺失的提示（如「无报价」）

  // ---------- 市场层 ----------
  function planMarket(id, qty) {
    const sell = pSell(id), buy = pBuy(id), vw = vendorPrice(id);
    const out = [];
    if (buy && buy > 0) {
      const net = buy * (1 - MARKET_TAX);
      out.push({
        layer: 'market', title: '即卖 · 卖给最高求购', value: net,
        detail: `求购价 ${fmtInt(buy)}，扣 3% 税到手 ${fmt(net)}/件，立即成交`,
        blocked: null, icon: '⚡'
      });
    }
    if (sell && sell > 0) {
      const net = sell * (1 - MARKET_TAX);
      out.push({
        layer: 'market', title: '市场挂单 · 最低卖价', value: net,
        detail: `挂 ${fmtInt(sell)}，扣 3% 税到手 ${fmt(net)}/件，需等买家`,
        blocked: null, icon: '🏷️'
      });
    }
    if (vw && vw > 0) {
      out.push({
        layer: 'market', title: '卖商人 · 仓库柜台', value: vw,
        detail: `商人收购价 ${fmtInt(vw)}/件，免税、即时成交、无需等买家（价格固定 = 物品价值 × 40%）`,
        blocked: null, icon: '🪙'
      });
    }
    if (!out.length) {
      out.push({
        layer: 'market', title: '市场与商人均不收', value: 0,
        detail: '当前没有该物品的市场报价，商人也不收（食物/药剂、首领掉落、副本材料、耳环、烟花等）',
        blocked: '无法变现', icon: '🏷️'
      });
    }
    return out;
  }

  // ---------- 炼金层 ----------
  function planAlchemy(id) {
    const d = DATA.dissolve[id];
    if (!d) return { plans: [], empty: '该物品不可溶解' };
    const out = [];
    for (const k of ['house', 'boss', 'enhance']) {
      const y = d[k];
      if (!y) continue;
      const [nm, eid] = ESS[k];
      const unit = essenceValue(eid);
      out.push({
        layer: 'alchemy', title: `炼金 → ${nm}`, value: y * unit,
        detail: `每件产 ${y.toFixed(2).replace(/\.?0+$/, '')} 份${nm}（需炼金 ${d.level} 级）` +
          (unit > 0 ? `，按 ${fmt(unit)}/份折算` : '，精华无价，无法折算'),
        blocked: null, note: unit > 0 ? null : '精华无价', icon: '⚗️'
      });
    }
    return { plans: out, empty: out.length ? null : '该物品不可溶解' };
  }

  // ---------- 家园层 ----------
  function planHouse(id) {
    const out = [];
    for (const fam of Object.keys(DATA.hp)) {
      for (const [iid, pts] of DATA.hp[fam]) {
        if (iid !== id) continue;
        const famName = FAM_NAMES[fam] || fam;
        const pointCost = housePointCost(fam);
        out.push({
          layer: 'house', title: `换家园点数 · ${famName}`, value: pts * pointCost,
          detail: `每件 ${pts} 点${famName}` + (pointCost > 0 ? `，按每点 ${fmt(pointCost)} 折算` : '，该类别点数无法折算'),
          blocked: null, note: pointCost > 0 ? null : '点数无价', icon: '🏠'
        });
      }
    }
    return { plans: out, empty: out.length ? null : '该物品不能交家园' };
  }

  // ---------- 派生层（制作，含多步链） ----------
  // 沿配方链向下搜索最多 MAX_DEPTH 层，算出「把手上 qty 件原始物品投入这条链，
  // 最终净换回多少金币」。负收益也保留 —— 用户需要看到「为什么不选挂市场」。
  const MAX_DEPTH = 4;
  const MAX_NODES = 6000;

  function planCraft(id, qty, st) {
    const out = [], blocked = [];
    const seen = new Set();
    const coins = st && Number.isFinite(st.coins) ? st.coins : Infinity;
    let nodes = 0;

    const walk = (curId, depth, path) => {
      if (depth > MAX_DEPTH || nodes > MAX_NODES) return;
      for (const { oid, r, usePer } of recipesUsing(curId)) {
        if (nodes > MAX_NODES) return;
        if (seen.has(oid)) continue;                // 防重入
        nodes++;

        // 本层其他原料（不含 curId 自身）的单次机会成本
        let otherCost = 0, missing = null;
        for (const [iid, iq] of r.inputs) {
          if (iid === curId) continue;
          const t = terminalValue(iid);
          if (!t || t.value <= 0) { missing = shortName(iid); break; }
          otherCost += t.value * iq;
        }

        const newPath = path.concat([{ id: oid, skill: r.skill, level: r.level, usePer, outPerCraft: r.qty || 1, otherCost }]);
        const chain = newPath.map((s) => shortName(s.id)).join(' → ');
        const tv = terminalValue(oid);

        if (missing) {
          blocked.push({ chain, depth, why: `原料「${missing}」无任何价值来源，无法估值` });
          continue;
        }
        if (!tv) {
          blocked.push({ chain, depth, why: `产物「${shortName(oid)}」无市场/炼金/家园价值` });
          continue;
        }

        // 整数模拟：从 qty 件原始物品出发
        let have = qty, totalOther = 0, feasible = true, shortAt = null;
        for (const s of newPath) {
          const crafts = Math.floor(have / s.usePer);
          if (crafts < 1) { feasible = false; shortAt = s; break; }
          totalOther += crafts * s.otherCost;
          have = crafts * s.outPerCraft;
        }
        if (!feasible) {
          blocked.push({ chain, depth, why: `库存不足：${shortName(shortAt.id)} 每 ${shortAt.usePer} 件才够做 1 次` });
          continue;
        }
        if (totalOther > coins) {
          blocked.push({ chain, depth, why: `资金不足：需垫资 ${fmt(totalOther)}，现有 ${fmt(coins)}` });
          continue;
        }

        const revenue = have * tv.value;
        const profit = revenue - totalOther;
        out.push({ path: newPath, endId: oid, endHow: tv.how, gainPer: profit / qty, profit, needCash: totalOther, endQty: have, depth });

        seen.add(oid);
        walk(oid, depth + 1, newPath);
        seen.delete(oid);
      }
    };

    walk(id, 1, []);

    const plans = out.map((o) => {
      const chain = o.path.map((s) => shortName(s.id)).join(' → ');
      const steps = o.path.length;
      const last = o.path[o.path.length - 1];
      const maxLevel = Math.max.apply(null, o.path.map((s) => s.level));
      const skills = [...new Set(o.path.map((s) => skillName(s.skill) + ' ' + s.level))].join('、');
      const cash = o.needCash > 0 ? `，需垫资 ${fmt(o.needCash)}` : '';
      return {
        layer: 'craft',
        title: `制作 ${chain}`,
        value: o.gainPer,
        detail: `${steps} 步（${skills}）→ ${fmtInt(o.endQty)} 件${itemName(o.endId)}，${o.endHow.label} ${fmt(o.endHow.unit)}/件${cash}`,
        blocked: null,
        steps, depth: o.depth, endId: o.endId, endHow: o.endHow, needCash: o.needCash,
        skill: last.skill, level: maxLevel, icon: steps > 1 ? '⛓️' : '🔨'
      };
    });
    plans.sort((a, b) => b.value - a.value);

    let empty = null;
    if (!plans.length && !blocked.length) empty = '没有任何配方以它为原料';
    return { plans: plans.slice(0, 6), total: plans.length, blocked, empty };
  }

  // ---------- 精通层 ----------
  // 精通只能靠「亲手制作产出」获得，仓库里这个物品的价值在于它能作原料
  // 做出「还能涨精通」的产物。
  //   costPerPoint = 补款 / 新增精通点（对齐 dviconomy 精通页「每点补款最低」，层内排序依据）
  //   value        = 每件本物品净换回金币（统一口径，含精通点估值与产物变现）
  function planMastery(id, qty, st) {
    const out = [];
    const mpv = masteryPointValue().value;
    const selfTv = terminalValue(id);
    const selfAsk = pSell(id);
    const coins = st && Number.isFinite(st.coins) ? st.coins : Infinity;

    for (const [oid, r] of Object.entries(DATA.craft)) {
      const oidN = Number(oid);
      if (noMastery(oidN)) continue;                 // 产物不给精通
      const uses = r.inputs.filter((i) => i[0] === id);
      if (!uses.length) continue;
      const usePer = uses[0][1];

      const oRar = rarityOf(oidN);
      const oHave = collectionOf(oidN, st);         // 历史产出累计
      const oGoal = nextGoal(oHave, oRar);
      if (!oGoal) continue;                          // 产物精通已满档
      const oGain = oGoal.gain;
      if (oGain <= 0) continue;

      const perCraft = r.qty || 1;
      const crafts = Math.ceil(oGoal.remaining / perCraft);
      const needInput = crafts * usePer;
      const haveInput = stockOf(id, st);
      const fromStock = Math.min(haveInput, needInput);
      const shortInput = needInput - fromStock;

      // 成本 = 库存原料的机会成本（按终端价值）+ 缺口原料的采购补款（按最低卖价）
      let cash = 0, opp = 0, why = null;
      const parts = [];
      opp += fromStock * (selfTv ? selfTv.value : 0);
      if (shortInput > 0) {
        if (!selfAsk || selfAsk <= 0) why = `缺口 ${fmtInt(shortInput)} ${shortName(id)} 无市场报价`;
        else { cash += shortInput * selfAsk; parts.push(`补${fmtInt(shortInput)}${shortName(id)}`); }
      }
      if (!why) {
        for (const [iid, iq] of r.inputs) {
          if (iid === id) continue;
          const total = crafts * iq;
          const have2 = stockOf(iid, st);
          const from = Math.min(have2, total);
          const short = total - from;
          const t = terminalValue(iid);
          opp += from * (t ? t.value : 0);
          if (short <= 0) continue;                    // 库存够，不需要买
          const a = pSell(iid);
          if (!a || a <= 0) { why = `缺口 ${fmtInt(short)} ${shortName(iid)} 无市场报价`; break; }
          cash += short * a;
          parts.push(`补${fmtInt(short)}${shortName(iid)}`);
        }
      }

      // 收益 = 精通点 × 点估值 + 产物变现
      const prodQty = crafts * perCraft;
      const prodTv = terminalValue(oidN);
      const prodVal = prodQty * (prodTv ? prodTv.value : 0);
      const pointVal = oGain * mpv;
      const net = pointVal + prodVal - cash - opp;
      const value = net / needInput;

      let blocked = null;
      if (why) blocked = why;
      else if (cash > coins) blocked = `资金不足：需补款 ${fmt(cash)}，现有 ${fmt(coins)}`;

      out.push({
        layer: 'mastery',
        title: `制作${itemName(oidN)}`,
        value,
        costPerPoint: cash / oGain,
        gain: oGain,
        goal: oGoal,
        craftId: oidN,
        crafts, needInput, shortInput, usePer, cash, pointVal, prodVal, opp,
        blocked,
        detail: `制作 ${fmtInt(crafts)} 次（${skillName(r.skill)} ${r.level} 级）产 ${fmtInt(oGoal.remaining)} 件 → 精通 ${fmtInt(oHave)}→${fmtInt(oGoal.target)}，` +
          (parts.length ? parts.join(' ') + '，' : '库存够用，') + `补款 ${fmt(cash)}`,
        icon: '📗'
      });
    }

    out.sort((a, b) => a.costPerPoint - b.costPerPoint);
    let empty = null;
    if (!out.length) {
      const anyUse = recipesUsing(id).length > 0;
      empty = anyUse ? '用它作原料的产物精通都已满档，或产物不给精通' : '没有任何配方以它为原料';
    }
    return { plans: out.slice(0, 3), total: out.length, empty };
  }

  // ================= 汇总 =================
  const LAYERS = [
    { key: 'market', name: '市场', icon: '🏷️' },
    { key: 'alchemy', name: '炼金', icon: '⚗️' },
    { key: 'house', name: '家园', icon: '🏠' },
    { key: 'craft', name: '派生制作', icon: '⛓️' },
    { key: 'mastery', name: '精通', icon: '📗' }
  ];

  // ================= 分层可见性设置 =================
  // 有些玩家不关心某几层（比如只玩市场、不碰炼金），可以在右上角设置里关掉。
  // 关闭后：分层明细里不显示该层，统一排序里也不出现该层的方案。
  // 持久化在 GM_setValue('dvi_hidden_layers')。
  const HIDDEN_KEY = 'dvi_hidden_layers';
  let hiddenLayers = new Set();
  try {
    const raw = typeof GM_getValue === 'function' ? GM_getValue(HIDDEN_KEY, null) : null;
    if (raw) {
      const arr = Array.isArray(raw) ? raw : JSON.parse(raw);
      if (Array.isArray(arr)) for (const k of arr) if (LAYERS.some((L) => L.key === k)) hiddenLayers.add(k);
    }
  } catch (e) { /* ignore */ }

  function saveHidden() {
    try {
      if (typeof GM_setValue === 'function') GM_setValue(HIDDEN_KEY, JSON.stringify([...hiddenLayers]));
    } catch (e) { /* ignore */ }
  }
  function toggleLayer(key) {
    if (hiddenLayers.has(key)) hiddenLayers.delete(key); else hiddenLayers.add(key);
    saveHidden();
    rerender();
  }
  const isLayerShown = (key) => !hiddenLayers.has(key);



  function analyze(id, st) {
    const qty = Math.max(1, stockOf(id, st));
    const market = planMarket(id, qty);
    const alch = planAlchemy(id);
    const house = planHouse(id);
    const craft = planCraft(id, qty, st);
    const mast = planMastery(id, qty, st);

    const layers = {
      market: { plans: market, empty: null },
      alchemy: { plans: alch.plans, empty: alch.empty },
      house: { plans: house.plans, empty: house.empty },
      craft: { plans: craft.plans, empty: craft.empty, blocked: craft.blocked, total: craft.total },
      mastery: { plans: mast.plans, empty: mast.empty, total: mast.total }
    };

    // 基准 = 市场最优变现价（无报价则为 0）
    const mktBest = market.filter((p) => !p.blocked).reduce((m, p) => Math.max(m, p.value), 0);
    const hasQuote = market.some((p) => !p.blocked);

    // 统一排序：只排可执行的方案
    const ranked = [];
    for (const L of LAYERS) for (const p of layers[L.key].plans) if (!p.blocked) ranked.push(p);
    ranked.sort((a, b) => b.value - a.value);

    return { id, qty, layers, ranked, base: mktBest, hasQuote };
  }

  // ================= 炼金界面：溶解盈亏 =================
  // 游戏炼金界面结构（实测）：
  //   .al-table
  //     .al-thead  → 物品 | 产出 | 每小时 | 拥有 | 溶解
  //     .al-tbody[data-al-rows]
  //       .al-trow[data-al-row][data-item][aria-pressed]   ← 勾选态在 aria-pressed
  //         .al-tname / .al-tnum(产出) / .al-tnum.al-thour / .al-tnum(拥有) / .al-tamt
  // 产物由 .al-products [data-al="product"][data-v="house|boss|enhance"] 决定。
  //
  // 盈亏口径：溶解得到的精华价值 − 「不溶解」能换到的最高价
  //   「不溶解」必须覆盖**所有**非炼金出路：即卖 / 挂单 / 卖商人 / 交家园 / **派生制作**。
  //   两条曾经踩过的坑：
  //     1. 若把「溶解成另一种精华」也算进机会成本 → 自己减自己（青铜剑：选强化判平 0）
  //     2. 若漏掉「派生制作」→ 结论完全失真。实测锡矿：炼金界面对比挂单判「赚 27」，
  //        但做成青铜烧瓶值 8,272/件 —— 差 300 倍。所以这里必须跑 planCraft 拿派生最优。
  const AL_JOB_ESS = { house: 779, boss: 778, enhance: 764 };
  const AL_JOB_NAME = { house: '家园精华', boss: '首领精华', enhance: '强化精华' };

  /**
   * 某物品「不溶解」的最优出路（每件金币）。
   * 复用仓库顾问面板的分层结果：市场 / 炼金以外的一切，取最大。
   * 返回 { value, label, layer, plan } —— plan 是最优方案本体（用于提示）。
   *
   * 缓存 key 必须带上**金币与库存**：派生路径有资金约束（totalOther > coins 直接排除），
   * 同一个物品在「有 10 亿」和「只有 100 金币」时最优出路完全不同。
   * 早先 key 只区分「有无 state」，导致钱多时算出的结果被钱少时复用 —— 缓存串味。
   */
  const altBestCache = {};
  function bestNonAlchemy(id, st) {
    const coins = st && Number.isFinite(st.coins) ? Math.round(st.coins) : -1;
    const qty = stockOf(id, st);
    // 资金只影响「够不够垫资」，按数量级分桶即可，避免金币小幅波动反复失效
    const coinBucket = coins < 0 ? 'N' : Math.floor(Math.log10(Math.max(1, coins)));
    const key = id + '|' + coinBucket + '|' + qty;
    if (altBestCache[key] !== undefined) return altBestCache[key];
    let res = null;
    try {
      const A = analyze(id, st);
      // analyze 的 ranked 已按价值降序，含全部层；挑第一个非炼金的
      for (const p of A.ranked) {
        if (p.layer === 'alchemy') continue;
        res = { value: p.value, label: p.title, layer: p.layer, plan: p };
        break;
      }
    } catch (e) { res = null; }
    altBestCache[key] = res;
    return res;
  }

  /** 某物品溶解成指定精华的盈亏（每件） */
  function alchemyVerdict(id, job, st) {
    const d = DATA.dissolve[id];
    if (!d) return null;
    const y = d[job];
    if (!y) return null;
    const unit = essenceValue(AL_JOB_ESS[job]);
    const gain = y * unit;                       // 溶解得到多少金币

    // 不溶解的最优出路：覆盖市场/商人/家园/派生制作
    const altBest = bestNonAlchemy(id, st);
    const alt = altBest ? altBest.value : 0;
    const altHow = altBest ? { kind: altBest.layer, label: altBest.label } : null;

    // 三种精华里最赚的那个（不含当前选中的）
    let bestOther = null;
    for (const k of ['house', 'boss', 'enhance']) {
      if (k === job) continue;
      const oy = d[k];
      if (!oy) continue;
      const ov = oy * essenceValue(AL_JOB_ESS[k]);
      if (!bestOther || ov > bestOther.value) bestOther = { job: k, value: ov, yield: oy };
    }

    // 全局最优：当前溶解 / 换个精华 / 不溶解，取最大
    const cands = [{ kind: 'this', label: '溶解→' + AL_JOB_NAME[job], value: gain }];
    if (bestOther) cands.push({ kind: 'essence', label: '溶解→' + AL_JOB_NAME[bestOther.job], value: bestOther.value });
    if (altBest && alt > 0) cands.push({ kind: 'other', label: altBest.label, value: alt, layer: altBest.layer });
    cands.sort((a, b) => b.value - a.value);
    const overall = cands[0];

    return {
      id, job, yield: y, unit, gain, alt, altHow, altPlan: altBest ? altBest.plan : null,
      delta: gain - alt,
      bestOther,
      overall,                       // 全局最优出路
      isBest: overall.kind === 'this', // 当前选中的精华是不是就是全局最优
      level: d.level
    };
  }

  /** 当前炼金窗口选中的产物（house/boss/enhance），没有则 null */
  function currentAlchemyJob() {
    // 实测：产物切换按钮在 .al-products 里，选中态用 aria-pressed="true"，值在 data-v
    const picked = document.querySelector('.al-products [data-al="product"][aria-pressed="true"]');
    if (picked && AL_JOB_ESS[picked.dataset.v]) return picked.dataset.v;
    // 兼容旧结构
    const alt = document.querySelector('[data-al-job][picked="true"], [data-al-job].on');
    if (alt && AL_JOB_ESS[alt.dataset.alJob]) return alt.dataset.alJob;
    // 退而求其次：读「当前产物」说明块
    const mk = document.querySelector('[data-al-make]');
    const txt = mk ? (mk.innerText || '') : '';
    if (/家园精华/.test(txt)) return 'house';
    if (/首领精华/.test(txt)) return 'boss';
    if (/强化精华/.test(txt)) return 'enhance';
    return null;
  }

  // ================= UI =================
  // 仓库顾问面板：固定悬浮在屏幕左侧，替代原来的鼠标跟随浮窗。
  // panelEnabled 表示用户是否点开了「仓库顾问」；未开启时悬停物品不显示任何东西。
  let tip, currentId = null, hideTimer = null;
  let panelEnabled = false;

  const PLACEHOLDER_HTML =
    '<div style="color:#a89a88;text-align:center;padding:26px 10px">' +
    '<div style="font-size:14px;font-weight:700;color:#e08a30;margin-bottom:6px">仓库处置顾问</div>' +
    '<div style="font-size:12.5px;line-height:1.7">把鼠标停在仓库物品上，<br>这里会列出它的每一条处置建议。</div>' +
    '</div>';

  function ensureTip() {
    if (tip && document.body.contains(tip)) return tip;
    // 清掉可能残留的旧浮窗（脚本被重复注入、或用户装过旧版本时会出现多个同 id 元素），
    // 否则闭包会继续操作旧元素，新样式不生效。
    for (const old of document.querySelectorAll('#dvi-advisor-tip')) old.remove();
    tip = document.createElement('div');
    tip.id = 'dvi-advisor-tip';
    tip.style.cssText = [
      'position:fixed', 'z-index:2147483647',
      'pointer-events:none',
      'width:360px', 'max-width:calc(100vw - 32px)',
      'max-height:calc(100vh - 72px)', 'min-height:60px',
      'overflow-y:auto', 'overflow-x:hidden', 'box-sizing:border-box',
      'scrollbar-width:thin', 'scrollbar-color:#8a6a4a transparent',
      'background:radial-gradient(120% 80% at 50% 0%, rgb(59,39,23) 0%, rgb(37,23,13) 65%, rgb(29,18,9) 100%)',
      'color:rgb(245,230,200)',
      'border:1px solid rgb(199,147,82)', 'border-radius:8px',
      'box-shadow:rgba(199,147,82,0.6) 0 0 0 1px inset, 0 8px 22px rgba(0,0,0,.45)',
      'font:13px/1.5 Mulish,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif',
      'padding:12px 14px', 'display:none'
    ].join(';');
    document.body.appendChild(tip);
    return tip;
  }

  /** 把面板贴到仓库窗口左侧外侧：跟仓库并排、紧贴窗口左边缘，不遮挡窗口内容 */
  function positionPanel() {
    if (!tip) return;
    const win = openBankWindow();
    const r = win ? win.getBoundingClientRect() : null;
    if (r && r.width > 40 && r.height > 40) {
      const pad = 8;
      const avail = Math.max(120, r.left - pad * 2);   // 窗口左边缘到屏幕左边的可用宽度
      tip.style.width = Math.min(360, avail) + 'px';
      tip.style.maxWidth = avail + 'px';
      tip.style.left = Math.max(8, Math.round(r.left - tip.offsetWidth - pad)) + 'px';
      tip.style.top = Math.round(r.top) + 'px';
      tip.style.maxHeight = Math.max(120, Math.round(r.height)) + 'px';
    } else {
      // 仓库窗口没打开时退回屏幕左上角
      tip.style.left = '16px';
      tip.style.top = '56px';
      tip.style.width = '360px';
      tip.style.maxHeight = 'calc(100vh - 72px)';
      tip.style.maxWidth = 'calc(100vw - 32px)';
    }
  }

  // 悬停仓库物品、面板显示处置建议时，暂时压制游戏原生的「物品信息」tooltip（DIV.tip），
  // 避免两个信息框叠在一起看不清。鼠标离开物品回到占位、或关闭顾问时恢复。
  let gameTipStyle = null;
  function suppressGameTip(on) {
    if (on) {
      if (!gameTipStyle) {
        gameTipStyle = document.createElement('style');
        gameTipStyle.id = 'dvi-suppress-game-tip';
        gameTipStyle.textContent = 'DIV.tip{display:none !important}';
        document.head.appendChild(gameTipStyle);
      }
    } else if (gameTipStyle) {
      gameTipStyle.remove();
      gameTipStyle = null;
    }
  }

  // 游戏给 .bank-grid 挂了 title="拖动排序"，鼠标停在格子上时浏览器会弹原生白色提示条，
  // 那是浏览器画的，CSS 盖不住、也拦不掉，只能临时把 title 摘掉。
  // 顾问开启且仓库开着时摘掉（原值存 data-dvi-title），关闭顾问或关仓库时还原。
  function suppressNativeTitle(on) {
    const grids = document.querySelectorAll('.bank-grid[title], .bank-grid [title]');
    for (const el of grids) {
      if (on) {
        if (!el.hasAttribute('data-dvi-title')) el.setAttribute('data-dvi-title', el.getAttribute('title') || '');
        el.removeAttribute('title');
      } else if (el.hasAttribute('data-dvi-title')) {
        el.setAttribute('title', el.getAttribute('data-dvi-title'));
        el.removeAttribute('data-dvi-title');
      }
    }
  }

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const LAYER_BADGE = {
    market: ['市场', '#7fa8e0'],
    alchemy: ['炼金', '#c08ae0'],
    house: ['家园', '#7bc47f'],
    craft: ['派生', '#e09a5a'],
    mastery: ['精通', '#d98ab0']
  };
  const badge = (layer) => {
    const b = LAYER_BADGE[layer] || [layer, '#a89a88'];
    return `<span style="display:inline-block;padding:0 4px;margin-right:5px;border-radius:3px;background:${b[1]}22;color:${b[1]};font-size:10.5px;line-height:15px;vertical-align:1px">${b[0]}</span>`;
  };
  const deltaColor = (d) => (d > 0 ? '#7bc47f' : d < 0 ? '#d9705a' : '#a89a88');

  function render(id, st) {
    const rar = rarityOf(id);
    const qty = Math.max(1, stockOf(id, st));
    let h = '';

    h += `<div style="display:flex;align-items:baseline;gap:8px;border-bottom:1px solid #4a3a22;padding-bottom:6px;margin-bottom:7px">`;
    h += `<span style="font-size:14px;font-weight:600;color:${RARITY_COLORS[rar]}">${esc(itemName(id))}</span>`;
    h += `<span style="margin-left:auto;color:#a89a88;font-size:11px">库存 ${fmtInt(qty)}</span>`;
    h += `</div>`;

    // 行情未就绪：不给结论，避免用过期价格误导
    if (!priceOk) {
      h += `<div style="color:#e08a30;padding:6px 0">${esc(priceErr || '正在获取实时行情')}…</div>`;
      h += `<div style="color:#7a6d5a;font-size:11px">价格决定各层收益，稍后自动刷新</div>`;
      return h;
    }

    const A = analyze(id, st);
    const mpv = masteryPointValue();

    // 基准行
    h += `<div style="font-size:11px;color:#a89a88;margin-bottom:8px">`;
    if (A.hasQuote) {
      h += `基准（市场最优变现）<span style="color:#e08a30;font-weight:600">${fmt(A.base)}</span>/件 · 其余各层显示相对基准的差额`;
    } else {
      h += `<span style="color:#e08a30">市场与商人均不收 → 基准 0</span> · 变现只能靠炼金/家园/派生`;
    }
    h += `</div>`;

    // ---------- 统一排序（放最上面：这是玩家最想先看到的结论）----------
    const rankedShown = A.ranked.filter((p) => isLayerShown(p.layer));
    h += `<div style="color:#a89a88;font-size:11px;margin:0 0 3px">最优解 · 前五（每件净换回金币）</div>`;
    if (!rankedShown.length) {
      h += `<div style="color:#7a6d5a;padding:4px 0">${A.ranked.length ? '已显示的层里没有可执行的行为（右上角可开启更多层）' : '没有任何可执行的行为'}</div>`;
    } else {
      rankedShown.slice(0, 5).forEach((p, i) => {
        h += `<div style="display:flex;gap:5px;align-items:baseline;padding:2px 0">`;
        h += `<span style="width:16px">${['🥇', '🥈', '🥉', '4', '5'][i]}</span>`;
        h += `<span>${badge(p.layer)}</span>`;
        h += `<span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.title)}</span>`;
        h += `<span style="color:#e08a30;font-weight:600;white-space:nowrap">${fmt(p.value)}</span>`;
        h += `</div>`;
      });
    }

    // ---------- 分层明细 ----------
    h += `<div style="color:#a89a88;font-size:11px;margin:10px 0 3px;border-top:1px solid #4a3a22;padding-top:7px">各层收益 · 每件净换回金币</div>`;
    for (const L of LAYERS) {
      if (!isLayerShown(L.key)) continue;
      const lay = A.layers[L.key];
      h += `<div style="margin-top:6px">`;
      h += `<div style="display:flex;align-items:baseline;gap:6px;color:${LAYER_BADGE[L.key][1]};font-size:11.5px;font-weight:600">`;
      h += `<span>${L.icon} ${L.name}层</span>`;
      if (L.key === 'mastery') {
        h += `<span style="color:#7a6d5a;font-weight:400;font-size:10.5px">点估值 ${fmt(mpv.value)}/点${mpv.custom ? '（手动）' : '（全游戏最低每点成本）'}</span>`;
      } else if (L.key === 'craft' && lay.total > lay.plans.length) {
        h += `<span style="color:#7a6d5a;font-weight:400;font-size:10.5px">共 ${lay.total} 条，显示前 ${lay.plans.length}</span>`;
      }
      h += `</div>`;

      if (!lay.plans.length) {
        h += `<div style="color:#7a6d5a;font-size:11px;padding:2px 0 2px 18px">${esc(lay.empty || '无')}</div>`;
      } else {
        lay.plans.forEach((p) => {
          const d = p.value - A.base;
          h += `<div style="padding:3px 0 3px 18px;border-bottom:1px dashed #3a2c1e">`;
          h += `<div style="display:flex;gap:6px;align-items:baseline">`;
          h += `<span style="font-weight:600">${esc(p.title)}</span>`;
          if (p.blocked) {
            h += `<span style="margin-left:auto;color:#7a6d5a;font-size:11px;white-space:nowrap">不可执行</span>`;
          } else {
            h += `<span style="margin-left:auto;color:#e08a30;font-weight:600;white-space:nowrap">${fmt(p.value)}</span>`;
            if (L.key !== 'market' && A.hasQuote) {
              h += `<span style="color:${deltaColor(d)};font-size:11px;white-space:nowrap;min-width:52px;text-align:right">${fmtSigned(d)}</span>`;
            }
          }
          h += `</div>`;
          if (p.blocked) {
            h += `<div style="color:#d9705a;font-size:11px">✕ ${esc(p.blocked)}</div>`;
          } else {
            h += `<div style="color:#a89a88;font-size:11px">${esc(p.detail || '')}`;
            if (p.note) h += ` <span style="color:#e08a30">· ${esc(p.note)}</span>`;
            if (L.key === 'mastery') {
              // 完整拆解放进 title（悬停可看），这里只留一行摘要 —— 每条省 2 行
              const full = `每点补款 ${fmt(p.costPerPoint)}｜点值 ${fmt(p.pointVal)} + 产物 ${fmt(p.prodVal)} − 补款 ${fmt(p.cash)} − 库存机会成本 ${fmt(p.opp)}`;
              h += ` · <span style="color:#7fa8e0" title="${esc(full)}">每点 ${fmt(p.costPerPoint)}</span>`;
              h += `<span style="color:#6a5d50" title="${esc(full)}"> ⓘ</span>`;
            }
            h += `</div>`;
          }
          h += `</div>`;
        });
      }

      // 派生层被排除的路径：给出原因（只列 2 条，其余折叠）
      if (L.key === 'craft' && lay.blocked && lay.blocked.length) {
        lay.blocked.slice(0, 2).forEach((b) => {
          h += `<div style="padding:2px 0 2px 18px;color:#7a6d5a;font-size:11px">`;
          h += `<span style="color:#8a7a66">${esc(b.chain)}</span> · <span style="color:#d9705a">✕ ${esc(b.why)}</span>`;
          h += `</div>`;
        });
        if (lay.blocked.length > 2) h += `<div style="padding-left:18px;color:#6a5d50;font-size:10.5px">另有 ${lay.blocked.length - 2} 条不可执行路径</div>`;
      }
      h += `</div>`;
    }

    h += `<div style="color:#6a5d50;font-size:10.5px;margin-top:7px">实时行情 ${priceTime ? esc(priceTime) : '—'} · 税 3% · 每 60 秒刷新 · 负收益照实显示</div>`;
    return h;
  }
  /** 面板固定悬浮在左侧，不再跟随鼠标。此处保留自检，防止空面板塌成黑条。 */
  function checkThin() {
    requestAnimationFrame(() => {
      if (!tip || tip.style.display !== 'block') return;
      const r = tip.getBoundingClientRect();
      const thin = (r.height <= 30 && r.width >= 80) || (r.width <= 30 && r.height >= 80);
      if (thin || r.width < 100 || r.height < 40) {
        console.warn('[DVI 顾问] 面板尺寸异常，已收起', Math.round(r.width) + 'x' + Math.round(r.height));
        hidePanel();
      }
    });
  }

  /** 面板已开启、但尚未悬停物品时，显示空白占位 */
  function showPanel() {
    if (!bankWindowOpen()) return;   // 仓库没开就不显示，避免留在主界面
    ensureTip();
    tip.innerHTML = PLACEHOLDER_HTML;
    tip.style.display = 'block';
    currentId = null;                // 回到占位 = 没有物品在显示，允许再次悬停同一物品正常触发
    positionPanel();
    tip.scrollTop = 0;
    clearTimeout(hideTimer);
    suppressGameTip(false);
    checkThin();
  }

  /** 面板开启时，把物品处置建议渲染到面板里 */
  function showItem(id) {
    if (!panelEnabled) return;
    // 已在显示同一物品（悬停时 mouseover 会因移入子元素重复触发）：不重渲染，避免闪烁
    if (currentId === id && tip && tip.style.display === 'block') return;
    const st = getState();
    ensureTip();
    let html;
    try {
      html = render(id, st);
    } catch (e) {
      // render 抛异常时退回占位，不能让面板留着空内容 + 边框塌成黑条
      showPanel();
      return;
    }
    // 内容为空或过短同样退回占位
    if (!html || html.length < 40) { showPanel(); return; }

    currentId = id;
    tip.innerHTML = html;
    tip.style.display = 'block';
    positionPanel();
    tip.scrollTop = 0;                       // 每次换物品都回到顶部
    markOverflow();
    clearTimeout(hideTimer);
    suppressGameTip(true);
    checkThin();
  }

  /** 内容超出 max-height 时，在顶部加一条「滚轮可看更多」提示 */
  function markOverflow() {
    if (!tip) return;
    const over = tip.scrollHeight > tip.clientHeight + 2;
    let hint = tip.querySelector('.dvi-scroll-hint');
    if (over && !hint) {
      hint = document.createElement('div');
      hint.className = 'dvi-scroll-hint';
      hint.style.cssText = 'position:sticky;top:-10px;margin:-10px -12px 6px;padding:3px 12px;' +
        'background:rgba(26,20,16,.96);border-bottom:1px solid #4a3a22;color:#7fa8e0;font-size:10.5px;text-align:center';
      hint.textContent = '↓ 内容较长，滚轮可滚动查看';
      tip.insertBefore(hint, tip.firstChild);
    } else if (!over && hint) {
      hint.remove();
    }
  }

  /** 收起面板（用户点「仓库顾问」关闭，或面板出现异常时） */
  function hidePanel() {
    clearTimeout(hideTimer);
    if (tip) tip.style.display = 'none';
    currentId = null;
    suppressGameTip(false);
    suppressNativeTitle(false);
  }

  /** 元素当前是否真的可见（自身与外层遮罩都不是隐藏态，且尺寸有效） */
  function isShown(el) {
    if (!el) return false;
    const veil = el.closest('.bank-veil');
    if (veil) {
      const vcs = getComputedStyle(veil);
      if (vcs.display === 'none' || vcs.visibility === 'hidden') return false;
    }
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 40 && r.height > 40;
  }

  // 游戏里 .bank-window 不止一个（可能有隐藏的模板/副本），
  // 必须取「带工具条的那个、且真可见」的窗口，否则会拿到 rect=0 的隐藏窗口误判。
  // 游戏里「所有弹窗」都复用 .bank-window / .bank-veil：
  // 仓库是 <section class="bank-window" data-bank-window>（外层 [data-bank-veil]），
  // 但炼金锅是 <section class="bank-window al-window" data-al-window>，市场是 .market-window，
  // 任务 / 强化 / 商店 / 统计 … 也全是 .bank-window。
  // 只按 .bank-window + 可见来判断，会把“任何开着的游戏窗口”当成仓库 ——
  // 所以顾问面板会跟着跑进炼金界面（而且位置还按炼金窗口算）。
  // 仓库窗口的独有标志：带 data-bank-window 属性；老版本/兜底看工具条里有没有「自动整理」按钮。
  function isBankWindowEl(w) {
    if (!w) return false;
    if (w.hasAttribute('data-bank-window')) return true;
    return !!w.querySelector('button[data-bank-arrange]');
  }

  function openBankWindow() {
    const tools = document.querySelector('.bank-tools');
    const main = tools ? tools.closest('.bank-window') : null;
    if (isBankWindowEl(main) && isShown(main)) return main;
    for (const w of document.querySelectorAll('.bank-window[data-bank-window]')) {
      if (isShown(w)) return w;
    }
    for (const w of document.querySelectorAll('.bank-window')) {
      if (isBankWindowEl(w) && isShown(w)) return w;
    }
    return null;
  }

  /** 仓库窗口当前是否真的可见（用来跟顾问面板联动） */
  function bankWindowOpen() {
    return !!openBankWindow();
  }

  // 面板可见 = 用户开了顾问 且 仓库窗口开着。
  // 关掉仓库时自动收起，重新打开仓库时按用户偏好自动恢复。
  // 注意：仓库重渲染会造成瞬时 rect=0，所以「判定关闭」要连续几拍确认，否则悬停物品时面板会闪一下就没。
  let closedStreak = 0;
  function syncPanelVisibility() {
    const open = bankWindowOpen();
    if (panelEnabled && open) {
      closedStreak = 0;
      if (!tip || tip.style.display !== 'block') showPanel();
      return;
    }
    // 用户主动关掉了顾问：立即收起，不用等确认
    if (!panelEnabled) {
      closedStreak = 0;
      if (tip && tip.style.display === 'block') hidePanel();
      return;
    }
    // 用户开着顾问、但仓库像关了：连续 3 拍（约 1.5 秒）仍关着才收起
    if (tip && tip.style.display === 'block') {
      closedStreak++;
      if (closedStreak >= 3) {
        closedStreak = 0;
        hidePanel();
      }
    }
  }

  // ================= 事件绑定 =================
  // 只认「真正的仓库窗口」里的格子。
  //
  // 市场窗口和仓库窗口共用 .bank-window / .bank-tools / .bank-grid 类名，
  // 光靠类名匹配会把市场里的物品格子也当成仓库格子 —— hover 市场物品就弹面板。
  //
  // 也不能用 openBankWindow()：它按「有 .bank-tools 且可见」挑窗口，市场窗口同样满足。
  // 真正的区分标志是「自动整理」按钮 button[data-bank-arrange] —— 只有仓库工具条有，
  // 市场工具条（搜索框 + 一仓库按钮）没有。
  function isBankWindow(win) {
    return !!win && !!win.querySelector('button[data-bank-arrange]');
  }
  function slotOf(target) {
    if (!target || !target.closest) return null;
    const el = target.closest('.bank-grid .slot[data-item], .bank-pack .slot[data-item], [data-bank-grid] .slot[data-item]');
    if (!el) return null;
    // 格子必须位于真正的仓库窗口内。
    // 市场窗口与仓库共用 .bank-window / .bank-tools / .bank-grid 类名，
    // 区分标志是「自动整理」按钮 button[data-bank-arrange] —— 只有仓库工具条有。
    const win = el.closest('.bank-window');
    if (!isBankWindow(win)) return null;
    const veil = win.closest('.bank-veil');
    if (veil) {
      const vcs = getComputedStyle(veil);
      if (vcs.display === 'none' || vcs.visibility === 'hidden') return null;
    }
    return el;
  }

  // 面板开启时：悬停物品 → 把处置建议渲染到左侧面板（不再跟随鼠标）
  document.addEventListener('mouseover', (e) => {
    if (!panelEnabled) return;
    const el = slotOf(e.target);
    if (!el) return;
    const id = Number(el.dataset.item);
    if (!id) return;
    showItem(id);
  }, true);

  // 鼠标离开物品 → 面板回到空白占位（面板保持打开）
  document.addEventListener('mouseout', (e) => {
    if (!panelEnabled) return;
    const el = slotOf(e.target);
    if (el && !el.contains(e.relatedTarget)) showPanel();
  }, true);

  // 面板内容超出 max-height 时，鼠标停在格子上滚轮即可滚动面板。
  // 面板是 pointer-events:none（不挡游戏点击），所以滚轮事件到不了它身上，
  // 这里在 document 捕获阶段拦截并转发。
  //
  // 滚到头/尾时**不能直接放行** —— 玩家本来想继续看面板下面的内容，
  // 结果滚过头把整个仓库滚走了。所以到头/尾后进入「吸附」状态：
  // 继续吞掉同方向的滚轮事件，直到玩家停手一小段时间（或反向滚动）才解锁。
  let wheelLockUntil = 0;
  document.addEventListener('wheel', (e) => {
    if (!tip || tip.style.display === 'none') return;
    if (tip.scrollHeight <= tip.clientHeight + 1) return;      // 没溢出，不用管
    const t = tip.getBoundingClientRect();
    // 只有鼠标在面板范围内（或就在当前格子上）才接管
    const inside = e.clientX >= t.left && e.clientX <= t.right && e.clientY >= t.top && e.clientY <= t.bottom;
    if (!inside && !slotOf(e.target)) return;

    const dy = e.deltaY;
    const maxScroll = tip.scrollHeight - tip.clientHeight;
    const atTop = tip.scrollTop <= 0 && dy < 0;
    const atBottom = tip.scrollTop >= maxScroll - 1 && dy > 0;
    const now = Date.now();
    const locked = now < wheelLockUntil;

    if (atTop || atBottom) {
      // 到头了：吞掉这次滚动并延长吸附时间，不让它穿透到游戏
      wheelLockUntil = now + 350;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (locked) {
      // 吸附期内：同方向的继续吞，反方向的解锁（玩家改主意了）
      const wantUp = dy < 0;
      const stickyDown = tip.scrollTop >= maxScroll - 1;
      if ((stickyDown && !wantUp) || (!stickyDown && wantUp)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      wheelLockUntil = 0;
    }
    tip.scrollTop += dy;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, passive: false });

  // ================= 炼金界面增强 =================
  // 在 .al-trow 末尾插入「盈亏」列，并在已选汇总处给出合计。
  const AL_CLS = 'dvi-al-cell';
  const AL_SUM_CLS = 'dvi-al-sum';
  const VERSION = '2.13.1';

  function styleOnce() {
    if (document.getElementById('dvi-al-style')) return;
    const s = document.createElement('style');
    s.id = 'dvi-al-style';
    s.textContent = [
      // 游戏把表格列宽放在 CSS 变量 --al-cols 里（定义在 .al-table，窄屏还有 html.m-on 变体）。
      // 首列是 minmax(0,1fr) 自适应，其余固定。
      //
      // ★ 绝对不要改 --al-cols，也不要用固定 grid-column:7 抢格子：
      //   别的插件（[SIK] DVI Insights）是在游戏原有列之后「追加」自己的列 ——
      //   它给 .al-table 加 .dvi-al-priced，写 `grid-template-columns: var(--al-cols) 6em`，
      //   再把「金币/精华」表头/单元格 append 进 .al-thead / .al-trow 靠自动排位落进那条 6em 轨道。
      //   我们早先把 --al-cols 撑成 7 列 + 固定 grid-column:7，结果：
      //     · 对方的列被挤进我们中间（挤掉「溶解」的位置），它自己的 6em 轨道空在最右边；
      //     · 固定列总宽超过 600px 窗口，第一列 minmax(0,1fr)（物品名）被压成 0 → 行里看不到物品名；
      //     · 表头比行多出滚动条宽 + 字号差（表头字号比行小，同一个 6em 算出的宽度不同），表头与下面的值整体错位。
      //   现在的做法：不碰 --al-cols；我们的盈亏列排到「表格里实际存在的所有列」之后，
      //   列号在 paintAlchemy 里按表头实际网格项数动态取（+1），宽度由我们自己定。
      //   grid-auto-flow:dense 是必须的：表头/行里我们是指定列的网格项，别的插件追加的列是自动排位。
      //   自动排位遇到「前面已有指定列的项」时，游标会停在最后一列，后到的自动项会被挤到第二行；
      //   dense 让自动项从行首重新找第一个空格，于是不管两个插件谁先 append，对方的列都稳定落进它自己的轨道。
      //
      // ★ 我们的列必须写进 grid-template-columns（显式轨道），不能只靠单元格撑出隐式轨道：
      //   游戏每次勾选/重算都会把表头和行 innerHTML 整体重绘，我们的表头按钮/盈亏单元格会短暂消失；
      //   若是隐式轨道，单元格一没这条轨道就跟着没了，整张表瞬间右移、60ms 后补回又弹回来
      //   —— 就是「点选物品行时闪烁跳跃」。写成显式轨道后，列位置始终纹丝不动。
      '.al-window .al-table:not(.kb-table){--dvi-al-w:104px}',
      'html.m-on .al-window .al-table:not(.kb-table){--dvi-al-w:88px}',
      '.al-window .al-table.dvi-al-priced:not(.kb-table){--dvi-al-w:88px}',
      '.al-window .al-table:not(.kb-table) :is(.al-thead,.al-trow){grid-auto-flow:dense;grid-auto-columns:var(--dvi-al-w,104px)}',
      '.al-window .al-table:not(.kb-table):not(.dvi-al-priced) :is(.al-thead,.al-trow){grid-template-columns:var(--al-cols) var(--dvi-al-w,104px)}',
      // [SIK] 在时窗口只有 600px，游戏的 4 个数字列(56/72/64/72) + [SIK] 的 6em(81px) + 我们的 88px
      // 会把首列「物品名」挤成 30px 看不到名字。只在这种时候把游戏那 4 个数字列收窄一点、列间距 8→6，
      // 给物品名腾出 ~100px；没有 [SIK] 时不动游戏原列宽。
      // 注意 --al-cols 依然只含「游戏自己的列」——[SIK] 的 `var(--al-cols) 6em` 就能正常接在后面。
      'html:not(.m-on) .al-window .al-table.dvi-al-priced:not(.kb-table){--al-cols:minmax(0,1fr) 48px 60px 52px 60px}',
      '.al-window .al-table.dvi-al-priced:not(.kb-table) :is(.al-thead,.al-trow){column-gap:6px}',
      // [SIK] 用 `grid-template-columns: var(--al-cols) 6em` 追加列，但 6em 按各自元素的字号算：
      // 表头字号（11~12px）比行字号（13.5~15px）小 → 同一个 6em 差十几像素，表头与行的列宽对不上。
      // 这里把它的列宽统一成「6 × 行字号」（由脚本写入 --dvi-al-em），再把我们这列接在它后面。
      // 限制在 >540px：≤540px 时 [SIK] 有自己的手机紧凑模板（媒体查询优先级更高），不抢它的。
      '@media (min-width:541px){.al-window .al-table.dvi-al-priced:not(.kb-table) :is(.al-thead,.al-trow){grid-template-columns:var(--al-cols) calc(6 * var(--dvi-al-em, 14px)) var(--dvi-al-w,88px)}}',
      '.dvi-al-cell{justify-self:end;text-align:right;font-variant-numeric:tabular-nums;font-size:11.5px;line-height:1.55;white-space:nowrap;max-width:100%;overflow:hidden}',
      '.dvi-al-cell b{font-weight:600}',
      '.dvi-al-win{color:#7bc47f}',
      '.dvi-al-lose{color:#d9705a}',
      '.dvi-al-even{color:#a89a88}',
      '.dvi-al-sub{display:block;margin-top:1px;color:#8a7a66;font-size:10px;line-height:1.35;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}',
      // 表头「盈亏」可点击切换排序（grid-column 由脚本按轨道数动态设置，见 paintAlchemy）
      '.dvi-al-head{justify-self:end;font-size:11px;color:#a89a88;font-weight:600;cursor:pointer;user-select:none;background:none;border:0;padding:0;font-family:inherit}',
      '.dvi-al-head:hover{color:#f5e6c8}',
      '.dvi-al-head[aria-pressed="true"]{color:#e08a30}',
      // 视觉重排：把 tbody 变成纵向 flex，用 order 控制显示次序。
      // 只改视觉顺序、不动 DOM —— 游戏的点击事件与重绘都不受影响。
      '.al-tbody.dvi-al-sorted{display:flex !important;flex-direction:column}',
      '.al-tbody.dvi-al-sorted>.al-trow{flex:0 0 auto}',
      // 赚的行整行轻微高亮，亏的压暗，一眼扫出该选哪些
      '.al-trow.dvi-al-rowwin{box-shadow:inset 3px 0 0 #7bc47f}',
      '.al-trow.dvi-al-rowlose{opacity:.72}',
      '.dvi-al-rank{display:inline-block;min-width:16px;margin-right:4px;color:#6a5d50;font-size:10px;text-align:right}',
      '.dvi-al-sum{margin:6px 0 4px;padding:6px 9px;border-radius:6px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.07);font-size:11.5px;line-height:1.6}',
      '.dvi-al-sum .dvi-al-row{display:flex;gap:10px;align-items:baseline}',
      '.dvi-al-sum .dvi-al-row>span:last-child{margin-left:auto;font-variant-numeric:tabular-nums;white-space:nowrap}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(s);
  }

  function verdictHTML(v) {
    if (!v) return `<span class="dvi-al-cell dvi-al-sub">—</span>`;
    if (!(v.unit > 0)) return `<span class="dvi-al-cell dvi-al-sub" title="精华无市场报价，无法折算">无价</span>`;
    const cls = v.delta > 0.5 ? 'dvi-al-win' : v.delta < -0.5 ? 'dvi-al-lose' : 'dvi-al-even';
    const sign = v.delta > 0.5 ? '赚' : v.delta < -0.5 ? '亏' : '平';
    const altTxt = v.altHow ? `不溶解最优：${v.altHow.label} ${fmt(v.alt)}/件` : '不溶解换不到钱';
    let tip = `溶解得 ${fmt(v.gain)}（${v.yield} 份 × ${fmt(v.unit)}）｜${altTxt}`;
    if (v.bestOther && v.bestOther.value > v.gain + 0.5) {
      tip += `｜改炼${AL_JOB_NAME[v.bestOther.job]}更赚：${fmt(v.bestOther.value)}`;
    }
    if (!v.isBest) tip += `｜★ 全局最优是「${v.overall.label}」${fmt(v.overall.value)}/件`;
    // 副行：优先告诉玩家「最划算的是什么」，而不是只报两个数。
    // 文案要短 —— 列宽有限，长了会溢出或与主行视觉上挤在一起。
    let sub;
    if (!v.isBest) {
      // 「溶解→家园精华」这类标签取箭头后的部分，短且够用；完整信息在 title 里
      const short = String(v.overall.label).replace(/^溶解→/, '').replace(/^制作\s*/, '制作');
      sub = `<span class="dvi-al-sub dvi-al-lose">→ ${esc(short)} 更赚</span>`;
    } else {
      sub = `<span class="dvi-al-sub dvi-al-win">★ 当前最划算</span>`;
    }
    return `<span class="dvi-al-cell ${cls}" title="${esc(tip)}">` +
      `<b>${sign} ${fmtSigned(v.delta)}</b><br>${sub}</span>`;
  }

  // 排序状态：1 = 盈亏降序（赚的在前，默认）、-1 = 升序、0 = 交回游戏自己的排序
  let alSort = 1;
  try {
    const sv = typeof GM_getValue === 'function' ? GM_getValue('dvi_al_sort', null) : null;
    if (sv !== null && sv !== undefined && sv !== '' && [-1, 0, 1].includes(Number(sv))) alSort = Number(sv);
  } catch (e) { /* ignore */ }
  const setAlSort = (v) => {
    alSort = v;
    try { if (typeof GM_setValue === 'function') GM_setValue('dvi_al_sort', v); } catch (e) { /* ignore */ }
    scheduleAlchemy();
  };

  /** 可排序的键：赚的在前；无价/不可溶解排最后 */
  const sortKeyOf = (v) => (v && v.unit > 0 ? v.delta : null);

  /** 计算样式里的轨道像素列表（注意：Chrome 的 gridTemplateColumns 会把隐式轨道也算进去） */
  function gridTracks(el) {
    const raw = String((el && getComputedStyle(el).gridTemplateColumns) || '');
    if (!raw || raw === 'none') return [];
    return raw.split(/\s+/).map((v) => parseFloat(v)).filter((n) => isFinite(n));
  }

  /**
   * 表格「已有多少列」——只能数表头里实际生成网格项的元素，不能数 getComputedStyle 的轨道：
   * 因为 Chrome 的 gridTemplateColumns 包含隐式轨道，我们自己的列在里面，
   * 拿它当列号会每画一次就 +1，凭空长出几十条轨道把整张表撑爆。
   *   · 游戏表头 5 个（物品/产出/每小时/拥有/溶解）；窄屏 html.m-on 隐藏了「每小时」→ 4 个；
   *   · [SIK] 的「金币/精华」表头也是表头里的一个子元素 → 自动 +1；
   *   · 排除我们自己的 .dvi-al-head。
   */
  function columnCount(thead) {
    if (!thead) return 5;
    let n = 0, hasSik = false;
    for (const el of thead.children) {
      if (el.classList.contains('dvi-al-head')) continue;
      if (el.classList.contains('dvi-al-cost-sort')) hasSik = true;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.position === 'absolute') continue;
      n++;
    }
    // [SIK] 已经给表格挂了 .dvi-al-priced，但它的「金币/精华」表头刚被游戏重绘清掉、还没补回来：
    // 那条 6em 轨道仍在模板里，列数要按「有它」算，否则我们会临时排到它的位置上（一帧闪动）。
    const table = thead.closest ? thead.closest('.al-table') : null;
    if (table && table.classList.contains('dvi-al-priced') && !hasSik) n += 1;
    return n || 5;
  }

  /** 确保表头里有我们的「盈亏」按钮（旧版残留的 <span> 没有 click 监听器，要重建） */
  function ensureAlchemyHead(thead) {
    if (!thead) return null;
    let h = thead.querySelector('.dvi-al-head');
    if (!h || h.tagName !== 'BUTTON' || !h.dataset.dviBound) {
      if (h) h.remove();
      h = document.createElement('button');
      h.type = 'button';
      h.className = AL_CLS + ' dvi-al-head';
      h.dataset.dviBound = '1';
      h.title = '点击切换：赚的在前 → 亏的在前 → 恢复游戏排序\n盈亏 = 溶解成精华 vs 不溶解能换到的最高价（卖/挂单/商人/家园/制作）';
      h.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        // 1 → -1 → 0 → 1
        setAlSort(alSort === 1 ? -1 : alSort === -1 ? 0 : 1);
      });
      thead.appendChild(h);
    }
    // 新按钮立刻写上文案与按下态：否则重绘后那几帧里表头「盈亏」是空的（宽度 0 的空白）
    const want = alSort === 1 ? '盈亏 ▾' : alSort === -1 ? '盈亏 ▴' : '盈亏';
    if (h.textContent !== want) h.textContent = want;
    const pr = alSort === 0 ? 'false' : 'true';
    if (h.getAttribute('aria-pressed') !== pr) h.setAttribute('aria-pressed', pr);
    return h;
  }

  /**
   * 同步补回「空壳节点」：表头盈亏按钮 + 每行的盈亏单元格（只建节点、定列号，不算文案）。
   * 游戏每次勾选/重算都会 innerHTML 整体重绘表头和行，我们的节点随之被清掉；
   * MutationObserver 是微任务，在浏览器绘制之前调用这里，就能保证本帧里列和单元格一直在，
   * 不会出现「列短暂消失 → 整表横跳 → 防抖补回 → 再弹一下」的闪烁跳跃。
   */
  function ensureAlchemyShell() {
    let needFill = false;
    try {
      const tbody = document.querySelector('.al-tbody[data-al-rows]');
      const thead = document.querySelector('.al-thead');
      if (!tbody || !thead) return false;
      const colIdx = String(columnCount(thead) + 1);
      const head = ensureAlchemyHead(thead);
      if (head && head.style.gridColumn !== colIdx) head.style.gridColumn = colIdx;
      for (const row of tbody.querySelectorAll('.al-trow[data-item]')) {
        let cell = row.querySelector('.' + AL_CLS);
        if (!cell) {
          cell = document.createElement('span');
          cell.className = AL_CLS;
          row.appendChild(cell);
        }
        if (!cell.dataset.dviHtml) needFill = true;
        if (cell.style.gridColumn !== colIdx) cell.style.gridColumn = colIdx;
      }
    } catch (e) { /* ignore */ }
    return needFill;
  }

  /**
   * 表头与每一行必须共用同一套列轨道，否则表头文字跟下面的数值对不上。
   * 两边实际可用宽度可能差两块：
   *   1) 竖向滚动条只在 .al-tbody 里，行比表头窄一个滚动条宽；
   *   2) 别的插件用 em 追加列时（[SIK] 的 `var(--al-cols) 6em`），表头字号比行字号小（11~12px vs 13.5~15px），
   *      同一个 6em 算出来的像素宽度就不一样。
   * 把差额补到表头右内边距上，让两边的 fr 首列一样宽，后面所有右对齐的列就严格对齐。
   */
  function alignAlchemyColumns(tbody, thead, sampleRow) {
    if (!thead || !sampleRow) return;
    try {
      // [SIK] 的 `6em` 在表头（12px）和行（15px）里算出不同宽度 → 先把 em 基准统一成行字号
      const table = tbody.closest('.al-table');
      if (table) {
        const em = parseFloat(getComputedStyle(sampleRow).fontSize) || 0;
        if (em > 0 && parseFloat(table.style.getPropertyValue('--dvi-al-em')) !== em) {
          table.style.setProperty('--dvi-al-em', em + 'px');
        }
      }
      const headT = gridTracks(thead);
      const rowT = gridTracks(sampleRow);
      const sumFixed = (a) => a.slice(1).reduce((s, n) => s + n, 0);
      const sb = Math.max(0, tbody.offsetWidth - tbody.clientWidth);
      const rowPR = parseFloat(getComputedStyle(sampleRow).paddingRight) || 0;
      let pad = rowPR + sb;
      if (headT.length > 1 && headT.length === rowT.length) pad += sumFixed(rowT) - sumFixed(headT);
      pad = Math.max(0, Math.round(pad));
      const cur = parseFloat(getComputedStyle(thead).paddingRight) || 0;
      if (Math.round(cur) !== pad) thead.style.paddingRight = pad + 'px';
    } catch (e) { /* ignore */ }
  }

  function paintAlchemy() {
    const tbody = document.querySelector('.al-tbody[data-al-rows]');
    if (!tbody) return;
    styleOnce();

    const job = currentAlchemyJob();
    const st = getState();
    const rows = [...tbody.querySelectorAll('.al-trow[data-item]')];
    if (!rows.length) return;

    // 补回表头「盈亏」按钮和每行的盈亏单元格节点（游戏重绘后它们会被清掉），再逐个算文案
    ensureAlchemyShell();
    const thead = document.querySelector('.al-thead');
    // 我们的列号 = 表格里已有的列数 + 1。列数按表头实际网格项数动态算，不写死：
    // 游戏 5 列 / 窄屏 4 列（隐藏每小时）/ [SIK] 再追加一列，我们永远排在最后。
    const colIdx = String(columnCount(thead) + 1);

    const headBtn = thead ? thead.querySelector('.dvi-al-head') : null;
    if (headBtn) {
      const txt = alSort === 1 ? '盈亏 ▾' : alSort === -1 ? '盈亏 ▴' : '盈亏';
      if (headBtn.textContent !== txt) headBtn.textContent = txt;
      headBtn.setAttribute('aria-pressed', alSort === 0 ? 'false' : 'true');
      if (headBtn.style.gridColumn !== colIdx) headBtn.style.gridColumn = colIdx;
    }

    let sumGain = 0, sumAlt = 0, nWin = 0, nLose = 0, nSel = 0;
    const entries = [];
    for (const row of rows) {
      const id = Number(row.dataset.item);
      if (!id) continue;
      const v = job ? alchemyVerdict(id, job, st) : null;

      let cell = row.querySelector('.' + AL_CLS);
      if (!cell) {
        cell = document.createElement('span');
        cell.className = AL_CLS;
        row.appendChild(cell);
      }
      if (cell.style.gridColumn !== colIdx) cell.style.gridColumn = colIdx;
      const html = verdictHTML(v);
      if (cell.dataset.dviHtml !== html) { cell.innerHTML = html; cell.dataset.dviHtml = html; }

      // 整行提示：赚的加绿边，亏的压暗
      const isWin = v && v.unit > 0 && v.delta > 0.5;
      const isLose = v && v.unit > 0 && v.delta < -0.5;
      row.classList.toggle('dvi-al-rowwin', !!isWin);
      row.classList.toggle('dvi-al-rowlose', !!isLose);

      entries.push({ row, id, v, key: sortKeyOf(v) });

      // 勾选行：合计用「拥有数量」
      const picked = row.getAttribute('aria-pressed') === 'true' || row.classList.contains('on');
      if (picked && v && v.unit > 0) {
        const have = stockOf(id, getState());
        sumGain += v.gain * have;
        sumAlt += v.alt * have;
        nSel++;
        if (v.delta > 0.5) nWin++; else if (v.delta < -0.5) nLose++;
      }
    }

    // 表头与数据行对齐（滚动条宽度差 / 别的插件 em 轨道宽度差，统一补到表头右内边距）
    alignAlchemyColumns(tbody, thead, rows[0]);

    // ---- 排序（只改视觉顺序，不动 DOM）----
    if (alSort !== 0 && job) {
      const withKey = entries.filter((e) => e.key !== null);
      const noKey = entries.filter((e) => e.key === null);
      withKey.sort((a, b) => (alSort > 0 ? b.key - a.key : a.key - b.key));
      const ordered = withKey.concat(noKey);
      ordered.forEach((e, i) => { e.row.style.order = String(i); });
      tbody.classList.add('dvi-al-sorted');
    } else {
      for (const e of entries) e.row.style.order = '';
      tbody.classList.remove('dvi-al-sorted');
    }

    // 已选汇总
    const win = document.querySelector('.al-window');
    if (!win) return;
    let sum = win.querySelector('.' + AL_SUM_CLS);
    if (!sum) {
      sum = document.createElement('div');
      sum.className = AL_SUM_CLS;
      const table = win.querySelector('.al-table');
      if (table && table.parentElement) table.parentElement.insertBefore(sum, table);
      else win.appendChild(sum);
    }

    let h = '';
    if (!priceOk) {
      h = `<div class="dvi-al-row"><span style="color:#e08a30">${esc(priceErr || '正在获取实时行情')}…</span></div>`;
    } else if (!job) {
      h = `<div class="dvi-al-row"><span style="color:#a89a88">先在上方选一种精华，这里会显示溶解盈亏</span></div>`;
    } else {
      const essName = AL_JOB_NAME[job];
      h += `<div class="dvi-al-row"><span><b>溶解 → ${essName}</b> · 盈亏 = 精华价值 − 不溶解能换到的最高价（卖/挂单/商人/家园/制作）</span>` +
        `<span style="color:#a89a88;white-space:nowrap">${alSort === 1 ? '已按盈亏排序：赚的在前' : alSort === -1 ? '已按盈亏排序：亏的在前' : '按游戏排序（点「盈亏」表头可切回）'} · v${VERSION}</span></div>`;
      if (nSel) {
        const d = sumGain - sumAlt;
        const cls = d > 0 ? 'dvi-al-win' : d < 0 ? 'dvi-al-lose' : 'dvi-al-even';
        const word = d > 0 ? '赚' : d < 0 ? '亏' : '持平';
        h += `<div class="dvi-al-row"><span>已选 ${nSel} 项（${nWin} 赚 / ${nLose} 亏）· 按现有库存</span>` +
          `<span class="${cls}"><b>合计${word} ${fmtSigned(d)}</b>（得 ${fmt(sumGain)} vs 变现 ${fmt(sumAlt)}）</span></div>`;
      } else {
        h += `<div class="dvi-al-row"><span style="color:#a89a88">点选行来选要溶解的物品 —— 勾选后这里给合计</span></div>`;
      }
    }
    if (sum.dataset.dviHtml !== h) { sum.innerHTML = h; sum.dataset.dviHtml = h; }
  }

  // 炼金窗口是动态重绘的，用 MutationObserver 跟随。
  // 分两条路：
  //   - 排序必须**同步**重排（resortNow）。游戏每次勾选都会重绘 tbody、清空行内 order，
  //     若等 60ms 防抖，玩家会看到整张表先跳回游戏原顺序再跳回来 —— 表现为「点一下就跳到最底层」。
  //   - 其余绘制（盈亏文字、汇总）仍走防抖，避免抖动。
  let alTimer = null;
  function scheduleAlchemy() {
    if (alTimer) return;
    alTimer = setTimeout(() => { alTimer = null; try { paintAlchemy(); } catch (e) { /* ignore */ } }, 60);
  }
  /** 只重排顺序，不重算文案 —— 轻量，可在 MutationObserver 里同步调用 */
  function resortNow() {
    try {
      const tbody = document.querySelector('.al-tbody[data-al-rows]');
      if (!tbody) return;
      if (alSort === 0 || !currentAlchemyJob()) {
        tbody.classList.remove('dvi-al-sorted');
        for (const r of tbody.querySelectorAll('.al-trow')) r.style.order = '';
        return;
      }
      const rows = [...tbody.querySelectorAll('.al-trow[data-item]')];
      const withKey = [], noKey = [];
      for (const r of rows) {
        const id = Number(r.dataset.item);
        const v = id ? alchemyVerdict(id, currentAlchemyJob(), getState()) : null;
        const k = sortKeyOf(v);
        (k === null ? noKey : withKey).push({ r, k });
      }
      withKey.sort((a, b) => (alSort > 0 ? b.k - a.k : a.k - b.k));
      // 赋值前先比较：浏览器只要 set 属性就派发 mutation，不管值变没变。
      // 不比较的话会形成「设置 order → observer 触发 → 再设置 order」的死循环，
      // 表现为界面持续重排、横向滚动条反复闪现。
      withKey.concat(noKey).forEach((e, i) => {
        const v = String(i);
        if (e.r.style.order !== v) e.r.style.order = v;
      });
      if (!tbody.classList.contains('dvi-al-sorted')) tbody.classList.add('dvi-al-sorted');
    } catch (e) { /* ignore */ }
  }

  // 玩家点了游戏自己的排序表头（物品/产出/每小时/拥有）时，交回控制权，
  // 否则游戏的排序会被我们的 order 覆盖，看起来像「点了没反应」。
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('[data-al-sort]') : null;
    if (!t) return;
    if (alSort !== 0) setAlSort(0);
  }, true);

  // 点选行时游戏会重绘 tbody 并清空 order。MutationObserver 是微任务，
  // 理论上在浏览器绘制前触发，但实测仍有闪跳，所以再补一道：
  // 点击后连续几帧同步重排，确保玩家看不到中间态。
  document.addEventListener('click', (e) => {
    const row = e.target && e.target.closest ? e.target.closest('.al-trow[data-item]') : null;
    if (!row) return;
    resortNow();
    let n = 0;
    const tick = () => {
      resortNow();
      if (++n < 6) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, true);

  function watchAlchemy() {
    const obs = new MutationObserver((muts) => {
      let needSort = false, needPaint = false;
      for (const m of muts) {
        const t = m.target;
        if (!t) continue;
        const inAl = (t.closest && (t.closest('.al-window') || t.closest('.al-products') || t.closest('.al-tbody'))) ||
                     (t.querySelector && t.querySelector('.al-window, .al-tbody, .al-trow'));
        if (!inAl) continue;
        // 行被重绘（childList）→ 必须立刻重排。游戏重绘 tbody 会清空行内 order，
        // 靠 childList 就能捕获，不需要监听 style（监听 style 会和我们自己写 order 互相触发）。
        if (m.type === 'childList') needSort = true;
        needPaint = true;
      }
      // 先同步补回被游戏重绘清掉的表头按钮/盈亏单元格，再同步重排（消除闪跳），最后走防抖补文案。
      // 顺序很重要：补节点必须在浏览器绘制前完成，否则会出现列/内容缺失的一帧。
      if (needSort) {
        const needFill = ensureAlchemyShell();
        resortNow();
        // 刚重建的行/表头：盈亏文案也同步补上（整表只有十几行，计算走缓存）。
        // 若只靠 60ms 防抖，会出现 3~4 帧「盈亏列空白」再刷出来 —— 看着就是一闪。
        if (needFill) { try { paintAlchemy(); } catch (e) { /* ignore */ } }
      }
      if (needPaint) scheduleAlchemy();
    });
    // 注意：attributeFilter 里不要加 style —— 我们自己会写 style.order，
    // 监听它会与 resortNow() 互相触发形成死循环。
    obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'class', 'data-picked'] });
    scheduleAlchemy();
  }

  // ================= 行情刷新 =================
  // 行情是所有估值的基础，价格一变各层收益就会变。
  // 因此只用实时行情，不使用任何内嵌旧快照；拉取失败时明确提示，不给过期结论。
  let priceOk = false, priceErr = null, lastTry = 0;

  function fetchPrices() {
    const url = 'https://deepveinidle.com/api/market/prices.json';
    lastTry = Date.now();
    const apply = (data) => {
      if (!data || !data.items || data.warming) {
        priceOk = false; priceErr = '行情生成中';
        rerender(); return;
      }
      const idx = {};
      for (const [id, it] of Object.entries(data.items)) {
        idx[id] = [it.lowestSell ?? null, it.highestBuy ?? null, it.avg7d ?? null, it.vol7d ?? 0];
      }
      priceIdx = idx;
      priceOk = true; priceErr = null;
      const d = new Date(data.generatedAt);
      priceTime = isNaN(d) ? null : d.toLocaleString('zh-CN', { hour12: false });
      clearCaches();
      rerender();
    };
    const fail = () => { priceOk = false; priceErr = '行情拉取失败'; rerender(); };

    try {
      if (typeof GM_xmlhttpRequest === 'function') {
        GM_xmlhttpRequest({
          method: 'GET', url,
          onload: (r) => { try { apply(JSON.parse(r.responseText)); } catch (e) { fail(); } },
          onerror: fail, ontimeout: fail
        });
        return;
      }
    } catch (e) { /* fall through */ }
    fetch(url).then((r) => r.json()).then(apply).catch(fail);
  }

  function clearCaches() {
    for (const k of Object.keys(hpCostCache)) delete hpCostCache[k];
    for (const k of Object.keys(essValCache)) delete essValCache[k];
    for (const k of Object.keys(termCache)) delete termCache[k];
    for (const k of Object.keys(altBestCache)) delete altBestCache[k];   // 不溶解最优出路也依赖行情
    mpvAuto = null;
  }

  function rerender() {
    try {
      if (tip && tip.style.display === 'block' && currentId) {
        const html = render(currentId, getState());
        // 行情切换瞬间 render 可能返回空/极短内容，此时必须收起面板，
        // 否则空面板带背景和边框会渲染成一条黑条
        if (html && html.length >= 40) {
          tip.innerHTML = html;
          markOverflow();
        } else {
          hidePanel();
        }
      }
    } catch (e) {
      try { hidePanel(); } catch (e2) { /* ignore */ }
    }
    try { paintAlchemy(); } catch (e) { /* ignore */ }
  }

  fetchPrices();
  // 行情每 5 分钟更新一次，这里 60 秒轮询，保证拿到的是最新一档
  setInterval(fetchPrices, 60 * 1000);
  // 鼠标悬停时如果距上次拉取超过 45 秒，顺手刷新一次
  document.addEventListener('mouseover', () => {
    if (Date.now() - lastTry > 45000) fetchPrices();
  }, true);

  // 监听炼金界面
  try { watchAlchemy(); } catch (e) { /* ignore */ }

  // ================= 右上角设置按钮 =================
  // 游戏右上角有一排按钮（投票/更新/邮件/菜单），实测占 x 1069–1233、y 6–40。
  // 早先放在 top:12px right:12px 正好压在「菜单切换」按钮上，玩家点不到游戏菜单。
  // 现在放到那排按钮的**下方**（top:48px），避开游戏 UI。
  let settingsBtn = null, settingsPanel = null;

  /** 游戏右上角那排按钮的底边 y —— 我们的按钮放在它下面，绝不重叠 */
  function topBarBottom() {
    let bottom = 0;
    for (const el of document.querySelectorAll('.top-controls, .top-icon, .top-menu-toggle, .top-bar')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4 || r.top > 200) continue;
      if (r.right < window.innerWidth - 400) continue;          // 只看右上角那一片
      bottom = Math.max(bottom, r.bottom);
    }
    return bottom;
  }

  function positionSettings() {
    if (!settingsBtn) return;
    // 游戏顶栏底边 + 8px 间距；量不到（页面异常/游戏未渲染）就退回 48px
    const base = topBarBottom();
    const top = base > 0 ? Math.round(base + 8) : 48;
    settingsBtn.style.top = top + 'px';
    if (settingsPanel) settingsPanel.style.top = (top + 36) + 'px';
  }

  function buildSettings() {
    if (settingsBtn && document.body.contains(settingsBtn)) return;

    settingsBtn = document.createElement('button');
    settingsBtn.id = 'dvi-advisor-settings-btn';
    settingsBtn.type = 'button';
    settingsBtn.title = 'DVI 仓库处置顾问 · 显示设置';
    settingsBtn.textContent = '⚙️';
    settingsBtn.style.cssText = [
      'position:fixed', 'top:48px', 'right:12px', 'z-index:2147483646',
      'width:30px', 'height:30px', 'border-radius:8px',
      'border:1px solid #5a4a2a', 'background:rgba(26,20,16,.92)', 'color:#f5e6c8',
      'font-size:15px', 'line-height:1', 'cursor:pointer', 'padding:0',
      'opacity:.55', 'transition:opacity .15s'
    ].join(';');
    settingsBtn.addEventListener('mouseenter', () => { settingsBtn.style.opacity = '1'; });
    settingsBtn.addEventListener('mouseleave', () => { settingsBtn.style.opacity = '.55'; });
    settingsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleSettingsPanel();
    });
    document.body.appendChild(settingsBtn);

    settingsPanel = document.createElement('div');
    settingsPanel.id = 'dvi-advisor-settings';
    settingsPanel.style.cssText = [
      'position:fixed', 'top:84px', 'right:12px', 'z-index:2147483646',
      'width:250px', 'display:none',
      // 近黑背景 + 无 min-height：一旦内容为空就会塌成一条 250x20 的黑条。
      // 给个最小高度兜底。
      'min-height:120px', 'box-sizing:border-box',
      'background:rgba(26,20,16,.98)', 'color:#f5e6c8',
      'border:1px solid #5a4a2a', 'border-radius:10px',
      'box-shadow:0 10px 30px rgba(0,0,0,.55)',
      'font:12.5px/1.5 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif',
      'padding:10px 12px'
    ].join(';');
    document.body.appendChild(settingsPanel);
    positionSettings();
    paintSettingsPanel();
  }

  function paintSettingsPanel() {
    if (!settingsPanel) return;
    let h = `<div style="font-weight:600;font-size:13px;margin-bottom:2px">显示设置</div>`;
    h += `<div style="color:#a89a88;font-size:11px;margin-bottom:8px">关掉不关心的层，面板会更短更清爽</div>`;
    for (const L of LAYERS) {
      const on = isLayerShown(L.key);
      h += `<label style="display:flex;align-items:center;gap:8px;padding:5px 0;cursor:pointer;user-select:none">`;
      h += `<input type="checkbox" data-dvi-layer="${L.key}" ${on ? 'checked' : ''} style="cursor:pointer;margin:0">`;
      h += `<span style="flex:1">${L.icon} ${L.name}</span>`;
      h += `<span style="color:${on ? '#7bc47f' : '#7a6d5a'};font-size:11px">${on ? '显示' : '隐藏'}</span>`;
      h += `</label>`;
    }

    const nHidden = hiddenLayers.size;
    if (nHidden) {
      h += `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #4a3a22;display:flex;align-items:center">`;
      h += `<span style="color:#e08a30;font-size:11px">已隐藏 ${nHidden} 层</span>`;
      h += `<button type="button" data-dvi-reset="1" style="margin-left:auto;background:none;border:1px solid #5a4a2a;color:#7fa8e0;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;font-family:inherit">全部显示</button>`;
      h += `</div>`;
    }
    h += `<div style="color:#6a5d50;font-size:10.5px;margin-top:8px">v${VERSION} · 设置自动保存</div>`;
    settingsPanel.innerHTML = h;

    settingsPanel.querySelectorAll('input[data-dvi-layer]').forEach((el) => {
      el.addEventListener('change', () => {
        toggleLayer(el.dataset.dviLayer);
        paintSettingsPanel();
      });
    });
    const reset = settingsPanel.querySelector('[data-dvi-reset]');
    if (reset) {
      reset.addEventListener('click', () => {
        hiddenLayers.clear();
        saveHidden();
        rerender();
        paintSettingsPanel();
      });
    }
  }

  function toggleSettingsPanel(force) {
    if (!settingsPanel) buildSettings();
    positionSettings();               // 游戏顶栏可能出现/变化，每次打开都重新量
    // 内容为空时不显示 —— 空面板是一条近黑横条
    if (force !== false && settingsPanel.innerHTML.length < 40) paintSettingsPanel();
    if (settingsPanel.innerHTML.length < 40) { settingsPanel.style.display = 'none'; return; }
    const show = force === undefined ? settingsPanel.style.display === 'none' : force;
    settingsPanel.style.display = show ? 'block' : 'none';
    if (show) paintSettingsPanel();
  }

  // 点面板外部关闭
  document.addEventListener('mousedown', (e) => {
    if (!settingsPanel || settingsPanel.style.display === 'none') return;
    if (settingsPanel.contains(e.target)) return;
    if (settingsBtn && settingsBtn.contains(e.target)) return;
    settingsPanel.style.display = 'none';
  }, true);

  // Esc 关闭
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && settingsPanel && settingsPanel.style.display !== 'none') {
      settingsPanel.style.display = 'none';
    }
  }, true);

  // 窗口尺寸变了重新定位（游戏顶栏宽度会跟着变）
  window.addEventListener('resize', () => { try { positionSettings(); } catch (e) { /* ignore */ } });

  try { buildSettings(); } catch (e) { /* ignore */ }
  // 游戏界面是异步渲染的，过一会儿再量一次，确保按钮落在顶栏下方
  setTimeout(() => { try { positionSettings(); } catch (e) { /* ignore */ } }, 1500);
  setTimeout(() => { try { positionSettings(); } catch (e) { /* ignore */ } }, 4000);

  // ================= 仓库顾问按钮 =================
  // 把「仓库顾问」按钮插到游戏仓库工具条(.bank-tools)里「自动整理」按钮的左侧。
  // 按钮直接沿用游戏 .bank-arrange 的原生样式（渐变底 + 金描边 + 立体阴影），保证视觉统一。
  /** 仓库窗口自己的工具条（市场等弹窗同样有 .bank-tools，必须限定在真正的仓库窗口里找） */
  function bankTools() {
    const direct = document.querySelector('.bank-window[data-bank-window] .bank-tools');
    if (direct) return direct;
    for (const w of document.querySelectorAll('.bank-window')) {
      if (!isBankWindowEl(w)) continue;
      const t = w.querySelector('.bank-tools');
      if (t) return t;
    }
    return null;
  }

  function ensureAdvisorButton() {
    const tools = bankTools();
    if (!tools) return;
    if (tools.querySelector('#dvi-advisor-btn')) return;
    const autoBtn = tools.querySelector('button[data-bank-arrange]');
    if (!autoBtn) return;

    const btn = document.createElement('button');
    btn.id = 'dvi-advisor-btn';
    btn.type = 'button';
    btn.className = 'bank-arrange';
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = '仓库顾问';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      togglePanel();
    });
    tools.insertBefore(btn, autoBtn);
    syncAdvisorBtn();
  }

  // 面板开启时按钮文字变金，其余与游戏按钮完全一致
  function syncAdvisorBtn() {
    const btn = document.querySelector('#dvi-advisor-btn');
    if (!btn) return;
    btn.setAttribute('aria-pressed', panelEnabled ? 'true' : 'false');
    btn.style.color = panelEnabled ? '#e08a30' : '';
  }

  function togglePanel(force) {
    panelEnabled = force === undefined ? !panelEnabled : force;
    syncAdvisorBtn();
    // 只记录用户偏好；实际显隐交给 syncPanelVisibility（仓库没开就不显示）
    syncPanelVisibility();
  }

  // 仓库工具条是游戏异步渲染的，出现后（或重新渲染后）补插按钮
  function watchBankTools() {
    const obs = new MutationObserver(() => {
      if (!document.querySelector('#dvi-advisor-btn')) ensureAdvisorButton();
    });
    obs.observe(document.body, { childList: true, subtree: true });
    ensureAdvisorButton();
    // 仓库窗口的开关是游戏内部状态切换，挂一个低频轮询同步面板显隐 + 位置
    setInterval(() => {
      ensureAdvisorButton();
      syncPanelVisibility();
      const shown = !!(tip && tip.style.display === 'block');
      suppressNativeTitle(shown);            // 面板在显示时，持续压掉「拖动排序」原生白条
      if (shown) positionPanel();
    }, 500);
  }

  try { watchBankTools(); } catch (e) { /* ignore */ }

  // ================= 菜单：精通点估值 =================
  try {
    if (typeof GM_registerMenuCommand === 'function') {
      GM_registerMenuCommand('设置精通点估值（当前 ' + fmt(masteryPointValue().value) + '）', () => {
        const cur = (typeof GM_getValue === 'function' ? GM_getValue(MPV_KEY, '') : '') || '';
        const v = window.prompt(
          '精通点估值（金币/点）。\n' +
          '留空 = 自动（全游戏最低每点原料成本）。\n' +
          '精通层与其它层统一排序时使用该值。',
          String(cur)
        );
        if (v === null) return;
        const n = Number(v);
        if (v === '' || !isFinite(n) || n <= 0) {
          if (typeof GM_setValue === 'function') GM_setValue(MPV_KEY, '');
        } else if (typeof GM_setValue === 'function') {
          GM_setValue(MPV_KEY, n);
        }
        clearCaches();
        rerender();
      });
    }
  } catch (e) { /* ignore */ }

  // 暴露调试接口
  try {
    const w = (typeof unsafeWindow !== 'undefined' ? unsafeWindow : window);
    w.__dviAdvisor = {
      analyze, render, itemName, totalPts, nextGoal, terminalValue, terminalValueEx,
      masteryPointValue, planMarket, planAlchemy, planHouse, planCraft, planMastery,
      alchemyVerdict, paintAlchemy, currentAlchemyJob,
      setMasteryPointValue: (v) => {
        if (typeof GM_setValue === 'function') GM_setValue(MPV_KEY, v === null || v === undefined ? '' : v);
        clearCaches(); rerender();
      },
      // 测试用：直接注入行情快照
      __setPrices: (idx) => { priceIdx = idx; priceOk = true; priceErr = null; clearCaches(); },
      clearCache: clearCaches
    };
  } catch (e) { /* ignore */ }
})();
