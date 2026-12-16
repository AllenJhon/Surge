# 上游数据摘要 (son.zhiaon.top/data/modules.json)

- 模块总数：1497
- 数据最新更新时间（max updatedAt）：2026-12-16T10:01:44Z
- 去重作者数：120
- 带面板模块：141
- 健康状态：{'unknown': 903, 'ok': 594}

## 失效模块排除（1 个，不发布）

判定方式：链接存活检测（见 data-source/url_audit.json），而非更新时间——上游全部 1511 条的 updatedAt 都在 2026-11，时间上看不出新旧，所以失效与否以模块实际加载的外部资源是否还活着为准。
排除规则：全部外部资源 URL 均已失效，或仓库地址 404；仅含规则、无外部资源的模块保留；403/429/401 判为未知（例如 kelee.one 在本机被 Cloudflare 屏蔽），不作失效处理。
- 上游总数 1497 个，发布 1478 个（按内容去重后）。

- apple-news-2（Apple News）：唯一的外部资源 URL 已失效：RULE-SET https://raw.githubusercontent.com/DivineEngine/Profiles/master/Surge/Ruleset/Extra/Apple/News.list 返回 404；模块本身除此规则集外无任何内容（仓库 https://github.com/Cyberenchanter/surge-scripts 正常）

## 分类统计

- 广告拦截：979
- 网络工具：174
- 脚本增强：110
- Apple 服务：78
- 流媒体：63
- 应用解锁：40
- 字幕翻译：19
- 规则分流：19
- 应用净化：15

## Top 作者

- 奶思：718
- bit-kitchen：53
- zqzess：43
- NSRingo：41
- nuvora-f44c84：35
- Black-Magic-Lab：35
- Rabbit-Spec：28
- VirgilClyne：27
- gsons：26
- mickeu：23
- BlackSpacee：23
- NobyDa：22
- yxjxx：21
- 许舟：20
- VirgilClyne[https://github.com/VirgilClyne]：19

## Top 标签

- 去广告：862
- 重写：376
- 视频：224
- 面板：148
- 解锁：126
- 社交：106
- 定时任务：102
- 电商：96
- 签到：71
- DNS：58
- 出行：42
- 音乐：24
- 银行支付：23
- 反追踪：22
- 运营商：13
- 地图导航：8
- 阅读：7
- 游戏：4
