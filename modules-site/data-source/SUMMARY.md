# 上游数据摘要 (son.zhiaon.top/data/modules.json)

- 模块总数：1867
- 数据最新更新时间（max updatedAt）：2026-12-23T17:01:51Z
- 去重作者数：155
- 带面板模块：149
- 健康状态：{'ok': 739, 'unknown': 1128}

## 失效模块排除（1 个，不发布）

判定方式：链接存活检测（见 data-source/url_audit.json），而非更新时间——上游全部 1511 条的 updatedAt 都在 2026-11，时间上看不出新旧，所以失效与否以模块实际加载的外部资源是否还活着为准。
排除规则：全部外部资源 URL 均已失效，或仓库地址 404；仅含规则、无外部资源的模块保留；403/429/401 判为未知（例如 kelee.one 在本机被 Cloudflare 屏蔽），不作失效处理。
- 上游总数 1867 个，发布 1848 个（按内容去重后）。

- apple-news-2（Apple News）：唯一的外部资源 URL 已失效：RULE-SET https://raw.githubusercontent.com/DivineEngine/Profiles/master/Surge/Ruleset/Extra/Apple/News.list 返回 404；模块本身除此规则集外无任何内容（仓库 https://github.com/Cyberenchanter/surge-scripts 正常）

## 分类统计

- 广告拦截：1263
- 网络工具：192
- 脚本增强：152
- Apple 服务：84
- 流媒体：67
- 应用解锁：44
- 规则分流：25
- 字幕翻译：23
- 应用净化：17

## Top 作者

- 奶思：719
- Servant9527：280
- bit-kitchen：53
- zqzess：43
- NSRingo：41
- nuvora-f44c84：35
- Black-Magic-Lab：35
- Rabbit-Spec：28
- VirgilClyne：27
- gsons：26
- BlackSpacee：23
- NobyDa：22
- VirgilClyne[https://github.com/VirgilClyne]：21
- yxjxx：21
- mickeu：20

## Top 标签

- 去广告：1139
- 重写：440
- 视频：251
- 解锁：182
- 面板：161
- 定时任务：138
- 社交：128
- 电商：118
- 签到：111
- DNS：60
- 出行：59
- 音乐：39
- 反追踪：31
- 银行支付：27
- 运营商：17
- 阅读：12
- 地图导航：11
- 游戏：4
