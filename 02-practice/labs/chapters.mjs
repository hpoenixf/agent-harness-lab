// 每条任务只列直接依赖。验收前再按这张表逐层检查前置文件。
export const chapters = {
  '01': {
    title: '留下两页原文',
    task: '从旧版和新版各取第二页，写下差别，连同出处另存一份。再遮住旧版的“仅”字。',
    start:
      'pageOf(book, page, library), compare(oldPage, newPage), save(dir, id, report), readReport(path), render(report)',
    hint: '页码从 1 开始。能说“新增”的依据藏在旧版。重名时不要覆盖原件。',
  },
  '02': {
    title: '按目录找页',
    needs: ['01'],
    task: '新版的格式说明搬家了。先取目录，再提议要读的页。试着让工具重复读同一页。',
    start:
      'A, B, moved, script(order), investigate(gateway, limit, library), byContents()',
    hint: '下一轮才能看到这轮的工具结果。把额度检查放在真正翻页之前。',
  },
  '03': {
    title: '拒绝越权读取',
    needs: ['01', '02'],
    task: '只准看 A。分别请求 B 的第 2 页和第 99 页，别泄露哪一页存在。',
    start: 'readAs(grant, args, library)',
    hint: '先看获准的书号集合。参数只收 book、page，资料库由调用方指定。',
  },
  '04': {
    title: '两位助手共用一次机会',
    needs: ['01', '02', '03'],
    task: '用 hook 记录每次派发和返回。把总额度从 2 改成 1，再改成 0。',
    start: 'pair(limit, hook), amend(draft, evidence)',
    hint: '检查第一次 await 之前有没有扣掉额度。交卷顺序不决定新旧版本顺序。',
  },
  '05': {
    title: '放不下整页时留下出处',
    needs: ['01'],
    task: '按命中词数排序。给正文留出有限空间，保留放不下的那页的书号、版本和页码。',
    start:
      'buildIndex(library), search(index, terms, count), fit(refs, budget, reserve), reopen(ref, library)',
    hint: '跳过过长正文后，下一页仍可能放得下。回读前先对版本。',
  },
  '06': {
    title: '区分长期偏好和临时要求',
    task: '同事想一直先看结论，但只在这一次要英文。关掉数据库再开一次。',
    start: 'notebook(file) → remember, prepare, forget, close',
    hint: '按 scope 保存偏好。language 属于本次任务。忘记之后要重新查库。',
  },
  '07': {
    title: '网页拿到的还是刚才那份报告吗',
    needs: ['01', '02'],
    task: '用 reader.html 配一个本机只读服务。打开报告后更换同名文件，再用旧标识请求脚注。',
    start: 'reader(dir), baseline(dir)',
    hint: '打开时给报告生成内容摘要。脚注和下载都要检查 copy，冲突返回 409。',
  },
  '08': {
    title: '到期后谁能交稿',
    needs: ['04'],
    task: '两条连接争同一份工作。甲先领，乙到期接手。让甲迟到一毫秒再写入。',
    start: 'queue(path) → submit, get, take, finish, cancel, close',
    hint: '在同一条 UPDATE 里检查状态、领取号和截止时间，再看影响了几行。',
  },
  '09': {
    title: '把单位也算进去',
    needs: ['01', '02'],
    task: '从两句上限说明计算新版减旧版。让正文和 CSV 共用结果，再把“每次”换成“每日”。',
    start: 'difference(oldPage, newPage), exportBoth(metrics)',
    hint: '先核对口径。CSV 行尾用 CRLF，保留单位和两张原文回执。',
  },
  10: {
    title: '收到答复后还能接着做',
    needs: ['01', '02', '09'],
    task: '收下“只看免费版”之后立即退出。重开，重送一次答复，再请求两次采用。',
    start: 'followup(file) → ask, receive, apply, get, close',
    hint: '问题号和任务号都要对上。已收到和已采用分开保存。',
  },
  11: {
    title: '同一张错页截图，三个起因',
    needs: ['01', '02'],
    task: '分别在选页、读取和保存时引入错误。只看引用页，三份报告都显示第一页。',
    start: 'trace(fault), review(row)',
    hint: '按 requested、actual、cited 的顺序排查。三个数字相同也要核对原文。',
  },
  12: {
    title: '明天还能交回同一份报告',
    needs: ['01', '02', '09'],
    task: '合并格式与上限。缺页时不能留下文件，第二次打开同一编号时让模型工厂一调用就报错。',
    start: 'deliver(dir, id, makeGateway, library)',
    hint: '先找文件，再创建模型接口。核对两种出处，分别试 3000 和 2999。',
  },
}
