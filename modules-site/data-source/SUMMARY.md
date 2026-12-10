# 上游数据摘要 (son.zhiaon.top/data/modules.json)

- 模块总数：1550
- 数据最新更新时间（max updatedAt）：2026-12-10T09:00:46Z
- 去重作者数：126
- 带面板模块：138
- 健康状态：{'ok': 647, 'unknown': 903}

## 失效模块排除（1 个，不发布）

判定方式：链接存活检测（见 data-source/url_audit.json），而非更新时间——上游全部 1511 条的 updatedAt 都在 2026-11，时间上看不出新旧，所以失效与否以模块实际加载的外部资源是否还活着为准。
排除规则：全部外部资源 URL 均已失效，或仓库地址 404；仅含规则、无外部资源的模块保留；403/429/401 判为未知（例如 kelee.one 在本机被 Cloudflare 屏蔽），不作失效处理。
- 上游总数 1550 个，发布 1530 个（按内容去重后）。

- apple-news-2（Apple News）：唯一的外部资源 URL 已失效：RULE-SET https://raw.githubusercontent.com/DivineEngine/Profiles/master/Surge/Ruleset/Extra/Apple/News.list 返回 404；模块本身除此规则集外无任何内容（仓库 https://github.com/Cyberenchanter/surge-scripts 正常）

## 分类统计

- 广告拦截：1000
- 网络工具：173
- 脚本增强：111
- Apple 服务：79
- 流媒体：67
- 应用解锁：67
- 字幕翻译：19
- 规则分流：19
- 应用净化：15

## Top 作者

- 奶思：719
- bit-kitchen：53
- zqzess：43
- NSRingo：41
- nuvora-f44c84：35
- Black-Magic-Lab：35
- Yu9191：31
- Rabbit-Spec：28
- VirgilClyne：27
- gsons：26
- mickeu：23
- BlackSpacee：23
- NobyDa：22
- yxjxx：21
- 许舟：20

## Top 标签

- 去广告：888
- 重写：385
- 视频：230
- 解锁：163
- 面板：146
- 社交：109
- 定时任务：103
- 电商：97
- 签到：69
- DNS：57
- 出行：41
- 音乐：26
- 银行支付：23
- 反追踪：21
- 运营商：13
- 地图导航：8
- 阅读：7
- 游戏：4
