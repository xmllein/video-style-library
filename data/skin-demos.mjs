// 每套皮肤自己的示范片。题材照这套皮肤“适合”的内容写，让人一眼看出它是拿来做什么片的；图鉴卡片和“用它做片”都用这里的。
// 字段：title 片名（显示在卡片上）；scenes 同片单格式；poster 暂停预览时停在第几秒（不写就停在第二段快结束的地方）。
// 换场从每段结束前 0.45 秒开始，poster 要避开。
// 加新皮肤时在这里补一条：三段左右，十来秒；有一段放进带头像的版式，好让窗口边框和头像框露出来。文案自己写，不用真实品牌和人名。
import { DEMO } from "../engine/moves.js";
export const SKIN_DEMOS = {
  blueprint: { title: "一个功能拆四块", scenes: [
    { move: "chapter-card", dur: 2.6, data: { tag: "方案 01", title: "一个功能拆四块", sub: "先拆开，再排期" } },
    { move: "break-apart", dur: 3.8, data: { center: "下单", items: ["选规格", "填地址", "付款", "看物流"] } },
    { move: "stairs", dur: 4.2, layout: "head-bar", head: "从草图到上线", data: { items: ["画草图", "做原型", "找人试", "再上线"] } }] },
  aurora: { title: "一句话出一张图", scenes: [
    { move: "title-rise", dur: 2.6, data: { title: "一句话出一张图", sub: "三步用上 AI 画图" } },
    { move: "talk-screen", dur: 5.6, captions: ["先写一句话", "等它把画面画出来", "挑一张最顺眼的"] },
    { move: "type-correct", dur: 4, data: { pre: "做封面最花时间的是", a: "到处找图", b: "想好那句话" } }], poster: 7.2 },
  darkroom: { title: "拍了三十天", scenes: [
    { move: "intro-count", dur: 3.6, data: { title: "拍了三十天" } },
    { move: "day-track", dur: 4.2, layout: "person-left", data: { items: ["第 1 天", "第 7 天", "第 30 天"], words: ["手会抖", "敢靠近", "会等光"] } },
    { move: "marker-sweep", dur: 3.8, data: { lines: ["好照片不是拍出来的", "是*等*出来的"] } }] },
  riso: { title: "周末市集", scenes: [
    { move: "intro-assemble", dur: 3.4, data: { title: "周末市集", sub: "这周六 老厂房见" } },
    { move: "bento-light", dur: 4, data: { items: ["手作", "咖啡", "旧书", "黑胶", "植物", "乐队"] } },
    { move: "count-up", dur: 3.2, layout: "corner-board", data: { to: 120, unit: "个摊位", label: "这一次来了" } }] },
  clay: { title: "松饼三步就成", scenes: [
    { move: "title-rise", dur: 2.6, data: { title: "松饼三步就成", sub: "周末早餐不用愁" } },
    { move: "check-list", dur: 4.4, layout: "corner-board", data: { title: "照着做", items: ["蛋白打到能立住", "小火加盖三分钟", "翻面再煎两分钟"] } },
    { move: "wrong-right", dur: 3.6, data: { a: "大火\n快煎", b: "小火\n慢等" } }] },
  manga: { title: "早起就是自律？", scenes: [
    { move: "slam-behind", dur: 3.6, data: { title: "早起就是自律", tag: "困一整天也算？" } },
    { move: "split-compare", dur: 3.6, data: { a: "硬撑着早起", b: "睡够了再干" } },
    { move: "jump-punch", dur: 3.2, data: { pre: "真正要管住的是", hit: "睡前的手机", post: "不是早上的闹钟" } }], poster: 6.5 },
  ink: { title: "一杯茶 五步泡", scenes: [
    { move: "chapter-card", dur: 2.8, data: { tag: "茶 · 第一课", title: "一杯茶 五步泡", sub: "慢一点，才出味道" } },
    { move: "link-nodes", dur: 4.2, layout: "head-bar", head: "泡茶的顺序", data: { items: ["温杯", "投茶", "注水", "出汤", "分杯"] } },
    { move: "quote-card", dur: 4, data: { lines: ["茶要等", "人也要等"], who: "老茶客的一句话" } }] },
  terminal: { title: "一行命令装好环境", scenes: [
    { move: "type-correct", dur: 4, data: { pre: "装环境最快的办法是", a: "照着教程点半天", b: "跑一行命令" } },
    { move: "check-list", dur: 4.4, layout: "corner-board", data: { title: "它替你做了四件事", items: ["拉代码", "装依赖", "跑测试", "启动服务"] } },
    { move: "count-up", dur: 3.2, data: { to: 42, unit: "秒", label: "从零到跑起来" } }] },
  swiss: { title: "涨价之后", scenes: [
    { move: "title-rise", dur: 2.6, data: { title: "涨价之后", sub: "一家咖啡店的五个月" } },
    { move: "bar-break", dur: 3.8, data: { items: [["一月", 22], ["二月", 30], ["三月", 34], ["四月", 41], ["五月", 96]], line: "涨价前的营业额" } },
    { move: "ring-fill", dur: 3.4, layout: "person-right", data: { value: 78, label: "的老客人留了下来" } }] },
  pixel: { title: "新手村三关", scenes: [
    { move: "intro-count", dur: 3.6, data: { title: "新手村三关" } },
    { move: "route-walk", dur: 4.6, layout: "head-bar", head: "走完三关就通关", data: { items: ["开机", "对焦", "构图"], end: "通关" } },
    { move: "pile-count", dur: 3.8, data: { to: 99, unit: "金币", title: "通关奖励" } }] },
  collage: { title: "这个月的书影音", scenes: [
    { move: "tile-wall", dur: 3.6, data: { title: "这个月的书影音", sub: "三本书 两部片 一张唱片" } },
    { move: "card-pile", dur: 4, layout: "corner-board", data: { items: ["一本慢慢读的小说", "一部看哭的电影", "一张循环的唱片", "都记在手账里"] } },
    { move: "outro-recap", dur: 4, data: { items: ["读一点", "看一点", "听一点"], end: "日子就有了纹理" } }], poster: 2.8 },
  chalk: { title: "天为什么是蓝的", scenes: [
    { move: "chapter-card", dur: 2.8, data: { tag: "第 3 课", title: "天为什么是蓝的", sub: "五分钟讲明白" } },
    { move: "funnel", dur: 4, layout: "person-left", data: { from: "七种颜色的阳光", to: "蓝光散得最开" } },
    { move: "marker-sweep", dur: 3.8, data: { lines: ["波长越短", "*散射*越强", "所以天是*蓝*的"] } }] },
  goldglass: { title: "拆一条参考片", scenes: [
    { move: "url-type", dur: 4, data: { tag: "参考片", url: "先看它怎么做的" } },
    { move: "screen-tags", dur: 4.4, layout: "corner-board", data: { stamp: "逐段拆", items: ["版式", "换场", "动作"] } },
    { move: "loop-cards", dur: 4.6, trans: "to-corner-card", data: { items: ["抖动", "视差", "回弹", "遮罩", "变焦", "变速"] } }] },
  hud: { title: "做视频的飞轮", scenes: [
    { move: "letter-punch", dur: 3.4, data: { title: "飞轮", next: "越转越省力" } },
    { move: "loop-ring", dur: 4.6, layout: "head-bar", head: "一圈只做四件事", data: { items: ["拍", "发", "看数据", "改"], center: "越做越准" } },
    { move: "curve-turn", dur: 3.8, data: { turn: "转到第三圈", end: "+320%" } }] },
  stage: { title: "截图工具学四招", scenes: [
    { move: "title-rise", dur: 2.6, data: { title: "截图工具学四招", sub: "学会一样，升一级" } },
    { move: "gear-up", dur: 5.6, data: { items: ["截得准", "改得清", "录得顺", "找得到"], end: "满级" } },
    { move: "check-list", dur: 4.2, layout: "corner-board", data: { title: "今天学会了", items: ["截：框一块就截下来", "改：箭头文字加打码", "录：点一下开始录屏", "找：历史里搜得到"] } }], poster: 7.6 },
  crayon: { title: "周末做本立体书", scenes: [
    { move: "draw-popup", dur: 4.4, data: { items: ["小房子", "狐狸", "花丛"], title: "周末做本立体书", sub: "一张卡纸就够" } },
    { move: "check-list", dur: 4, layout: "person-left", data: { title: "先备齐四样", items: ["卡纸", "蜡笔", "剪刀", "双面胶"] } },
    { move: "domino-stand", dur: 4.2, data: { items: ["山", "树", "船", "鸟", "花", "屋", "狐"], title: "一页一页站起来" } }], poster: 3.4 },
  papertown: { title: "换个角度就有路", scenes: [
    { move: "line-to-road", dur: 4.6, data: { items: ["先看清", "再动手", "走下去"], title: "换个角度就有路" } },
    { move: "street-rise", dur: 5.2, data: { items: ["写", "拍", "剪", "配音", "封面", "发布"], title: "这就到了" } },
    { move: "book-close", dur: 4, data: { items: ["看见", "转身", "出发"], title: "转个身", sub: "路一直都在" } }], poster: 4.2 },
};
/** 这套皮肤的示范片；混搭和没写的用通用那条 */
export const demoOf = (id) => SKIN_DEMOS[id] || DEMO;
/** 暂停预览时停在哪一秒 */
export const posterOf = (f) => f.poster ?? (f.scenes[1] ? (f.scenes[0].dur || 3) + Math.min((f.scenes[1].dur || 3) * .88, (f.scenes[1].dur || 3) - .6) : 2);
/** 一句话说清这条示范片：片名加上用到的动作 */
export const demoLine = (f, MOVE) => `${f.title ? `《${f.title}》` : "同一条片，只换皮肤"}：${f.scenes.map((x) => MOVE[x.move]?.zh || x.move).join(" → ")}`;
