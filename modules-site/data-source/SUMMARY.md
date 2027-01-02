# 上游数据摘要 (son.zhiaon.top/data/modules.json)

- 模块总数：1870
- 数据最新更新时间（max updatedAt）：2027-01-02T04:01:46Z
- 去重作者数：141
- 带面板模块：151
- 健康状态：{'unknown': 1128, 'ok': 742}

## 失效模块排除（1 个，不发布）

判定方式：链接存活检测（见 data-source/url_audit.json），而非更新时间——上游全部 1511 条的 updatedAt 都在 2026-11，时间上看不出新旧，所以失效与否以模块实际加载的外部资源是否还活着为准。
排除规则：全部外部资源 URL 均已失效，或仓库地址 404；仅含规则、无外部资源的模块保留；403/429/401 判为未知（例如 kelee.one 在本机被 Cloudflare 屏蔽），不作失效处理。
- 上游总数 1870 个，发布 1853 个（按内容去重后）。

- apple-news-2（Apple News）：唯一的外部资源 URL 已失效：RULE-SET https://raw.githubusercontent.com/DivineEngine/Profiles/master/Surge/Ruleset/Extra/Apple/News.list 返回 404；模块本身除此规则集外无任何内容（仓库 https://github.com/Cyberenchanter/surge-scripts 正常）

## 分类统计

- 广告拦截：1263
- 网络工具：195
- 脚本增强：153
- Apple 服务：85
- 流媒体：65
- 应用解锁：44
- 规则分流：25
- 字幕翻译：23
- 应用净化：17

## Top 作者

- 奶思：719
- Servant9527：280
- bit-kitchen：53
- zhiaon：49
- zqzess：43
- NSRingo：41
- nuvora-f44c84：35
- Black-Magic-Lab：35
- Rabbit-Spec：28
- VirgilClyne：27
- gsons：26
- BlackSpacee：23
- VirgilClyne[https://github.com/VirgilClyne]：22
- NobyDa：22
- yxjxx：21

## Top 标签

- 去广告：1137
- 重写：440
- 视频：250
- 解锁：184
- 面板：163
- 定时任务：140
- 社交：126
- 电商：117
- 签到：111
- DNS：63
- 出行：58
- 音乐：39
- 反追踪：30
- 银行支付：27
- 运营商：17
- 阅读：12
- 地图导航：11
- 游戏：4
