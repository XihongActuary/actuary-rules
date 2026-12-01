// 西红精算 · 拓展资源导航（监管/协会/国际精算组织/国际准则/咨询与再保险）
// 全部为公开外部资源，无需阅读口令；域名已于 2026-12-01 核实有效
(function () {
  window.RES_CATS = [
    { id: "cnreg", name: "监管与官方机构", color: "#b53d2e" },
    { id: "cnass", name: "中国行业协会", color: "#bb8a1f" },
    { id: "intl", name: "国际精算组织", color: "#2f6b5a" },
    { id: "std", name: "国际准则与保险监管", color: "#185fa5" },
    { id: "consult", name: "咨询与再保险研究", color: "#6b4f9e" }
  ];
  window.RESOURCES = [
    // ---- 监管与官方机构 ----
    { cat: "cnreg", name: "国家金融监督管理总局", domain: "nfra.gov.cn", url: "https://www.nfra.gov.cn",
      desc: "保险业主管监管机构。看什么：政策法规栏目（规章、规范性文件原文）、征求意见稿（提前预判新规走向）、银行业保险业主要监管指标统计数据。" },
    { cat: "cnreg", name: "中国政府网 · 国务院政策文件库", domain: "gov.cn", url: "https://sousuo.www.gov.cn/zcwjk/policyRetrieval",
      desc: "本库「官方直链」的抓取来源。部委文件全文检索库，2018 年以来发文覆盖最全，支持按发文机关与年份筛选。" },
    { cat: "cnreg", name: "中国人民银行", domain: "pbc.gov.cn", url: "http://www.pbc.gov.cn",
      desc: "看什么：金融稳定报告（保险业风险章节）、宏观审慎政策、利率环境与货币政策——定价假设与投资假设的宏观依据。" },
    { cat: "cnreg", name: "财政部 · 会计司", domain: "kjs.mof.gov.cn", url: "http://kjs.mof.gov.cn",
      desc: "企业会计准则的官方发布口。看什么：25 号准则（保险合同）原文、实施问答与应用指南——IFRS17 中国口径（新保险合同准则）的权威解释源。" },
    { cat: "cnreg", name: "中国人大网", domain: "npc.gov.cn", url: "http://www.npc.gov.cn",
      desc: "《保险法》等法律全文的权威发布渠道。查法律条文（如保险合同章、保险公司设立与经营规则）以此为准。" },
    { cat: "cnreg", name: "中国保险保障基金有限责任公司", domain: "cisf.cn", url: "http://cisf.cn",
      desc: "保障基金筹集、管理与风险处置主体。看什么：《保险业风险观察》期刊（行业风险深度分析）、风险处置案例。" },
    { cat: "cnreg", name: "国家统计局", domain: "stats.gov.cn", url: "https://www.stats.gov.cn",
      desc: "人口结构、GDP、CPI、工资等宏观统计——人口死亡率趋势、通胀假设、经济情景生成的官方数据底座。" },
    // ---- 中国行业协会 ----
    { cat: "cnass", name: "中国保险行业协会", domain: "iachina.cn", url: "https://www.iachina.cn",
      desc: "行业自律与交流平台。看什么：财产险/人身险示范条款、行业交流与自律规则、保险公司信息披露汇总。" },
    { cat: "cnass", name: "中国精算师协会", domain: "e-caa.org.cn", url: "https://www.e-caa.org.cn",
      desc: "精算师职业资格主管协会。看什么：精算考试大纲与报名（金规〔2023〕3号体系）、经验分析办公室的生命表与发病率研究、精算实践标准。" },
    { cat: "cnass", name: "中国保险资产管理业协会", domain: "iamac.org.cn", url: "https://www.iamac.org.cn",
      desc: "保险资管行业自律组织。看什么：债权/股权投资计划与资产支持计划注册、行业资金运用研究——ALM 与投资端视角的重要信息源。" },
    // ---- 国际精算组织 ----
    { cat: "intl", name: "SOA 北美精算师协会", domain: "soa.org", url: "https://www.soa.org",
      desc: "全球最大的精算师组织之一。看什么：研究报告库（IFRS17 实施、长寿风险、退休保障）、精算考试体系、产品设计与定价专题研究。" },
    { cat: "intl", name: "IFoA 英国精算师协会", domain: "actuaries.org.uk", url: "https://www.actuaries.org.uk",
      desc: "英国精算师协会。看什么：精算职业标准（APS）、英国 Solvency II 改革动态、公共政策研究（长护、养老、气候风险）。" },
    { cat: "intl", name: "IAA 国际精算师协会", domain: "actuaries.org", url: "https://www.actuaries.org",
      desc: "全球精算组织联合会。看什么：国际精算准则 ISAP、精算教育 syllabus、与 IAIS/IFRS 联动的行业立场文件。" },
    { cat: "intl", name: "CAS 北美非寿险精算师协会", domain: "casact.org", url: "https://www.casact.org",
      desc: "非寿险精算专业组织。看什么：财产险准备金评估、定价与巨灾风险研究——非寿险精算师的核心外文文献源。" },
    // ---- 国际准则与保险监管 ----
    { cat: "std", name: "IFRS Foundation 国际财务报告准则基金会", domain: "ifrs.org", url: "https://www.ifrs.org",
      desc: "IFRS 17「保险合同」官方准则源头。看什么：准则原文与修订（2024 合同层面适应性修订）、Effect Analysis 实施影响分析、会议纪要。" },
    { cat: "std", name: "IAS Plus（德勤 IFRS 专题站）", domain: "iasplus.com", url: "https://www.iasplus.com",
      desc: "第三方 IFRS 解读最全的免费站。看什么：IFRS 17 中文/英文逐条解读、各国实施进度追踪、准则修订新闻——比官网更易读。" },
    { cat: "std", name: "IAIS 国际保险监管者协会", domain: "iaisweb.org", url: "https://www.iaisweb.org",
      desc: "全球保险监管标准制定者。看什么：ICP 保险核心原则、IRP 国际监管规则（G-SII 认定）、ComFrame——中国偿二代「与国际接轨」的参照系。" },
    { cat: "std", name: "EIOPA 欧洲保险与职业养老金监管局", domain: "eiopa.europa.eu", url: "https://www.eiopa.europa.eu",
      desc: "欧盟 Solvency II 体系监管者。看什么：Solvency II 技术标准、风险自由化基准利率（RFR）、行业风险仪表盘——欧洲偿付能力的对标样本。" },
    { cat: "std", name: "NAIC 美国保险监管官协会", domain: "naic.org", url: "https://www.naic.org",
      desc: "美国州级保险监管协调组织。看什么：RBC 风险资本体系、US GAAP 长期险合同披露新规（LDTI）、Model Law 范本法规。" },
    // ---- 咨询与再保险研究 ----
    { cat: "consult", name: "Swiss Re Institute 瑞士再保险研究院", domain: "swissre.com", url: "https://www.swissre.com/institute.html",
      desc: "看什么：sigma 系列报告（全球保险市场展望、新兴风险）、经济情景与自然巨灾数据——再保险视角的全球行业地图。" },
    { cat: "consult", name: "Munich Re 慕尼黑再保险", domain: "munichre.com", url: "https://www.munichre.com",
      desc: "看什么：NatCatSERVICE 自然巨灾统计、寿险/健康险核保研究、创新风险洞察——健康险与核保专题的权威外文源。" },
    { cat: "consult", name: "Milliman 明德精算", domain: "milliman.com", url: "https://www.milliman.com",
      desc: "精算咨询专业所。看什么：IFRS 17 实施白皮书、偿付能力与资本管理报告、产品开发与费率专题——技术深度最接近实务。" },
    { cat: "consult", name: "WTW 韦莱韬悦", domain: "wtwco.com", url: "https://www.wtwco.com",
      desc: "看什么：全球保险财务洞察（IFRS 17 披露横向调研）、偿付能力与资本优化报告——同行 IFRS17 实践对比的最佳来源。" },
    { cat: "consult", name: "Aon 怡安", domain: "aon.com", url: "https://www.aon.com",
      desc: "看什么：再保险市场报告（年度 RMT）、风险转移创新（ILS/巨灾债券）、人力资本与福利精算洞察。" },
    { cat: "consult", name: "Deloitte 德勤（中国）", domain: "deloitte.com", url: "https://www2.deloitte.com/cn/zh.html",
      desc: "看什么：中国保险业深度报告、IFRS 17 转型中文指引、保险科技与数字化研究——中文产出质量最高的四大之一。" },
    { cat: "consult", name: "PwC 普华永道（中国）", domain: "pwc.cn", url: "https://www.pwc.cn",
      desc: "看什么：保险行业中文洞察、IFRS 17 与新准则解读、行业并购与偿付能力专题。" },
    { cat: "consult", name: "KPMG 毕马威（中国）", domain: "kpmg.com", url: "https://home.kpmg/cn/zh/home.html",
      desc: "看什么：中国保险业季度观察（偿付能力横向对比）、IFRS 17 实施调研——季度系列对同业横向比较很实用。" },
    { cat: "consult", name: "EY 安永（中国）", domain: "ey.com", url: "https://www.ey.com/zh_cn",
      desc: "看什么：保险业中文洞察、IFRS 17 会计与实务专刊、保险业风险与合规研究。" }
  ];
})();
