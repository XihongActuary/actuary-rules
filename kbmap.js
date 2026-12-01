// kbmap.js —— 跨库知识点映射：制度主题 → 西红精算知识库网络的相邻知识点（带摘要）
// 用于详情页「相关知识」区块，实现「查定义 → 掌握知识 → 具备运用能力」
(function () {
  window.KBMAP = [
    {
      kw: ["偿付能力", "最低资本", "实际资本", "偿二代", "风险综合评级", "压力测试", "资本分级", "资本补充", "偿付能力充足率"],
      items: [
        { lib: "C-ROSS II 偿付能力知识库", title: "实际资本与资本分级", desc: "核心资本、附属资本的认定标准与损失吸收能力", url: "https://xihongactuary.github.io/cross-solvency/" },
        { lib: "C-ROSS II 偿付能力知识库", title: "最低资本计量", desc: "保险风险、市场风险、信用风险最低资本及相关系数汇总", url: "https://xihongactuary.github.io/cross-solvency/" }
      ]
    },
    {
      kw: ["资产负债", "久期", "现金流", "资金运用", "投资", "利率风险", "错配", "配置"],
      items: [
        { lib: "ALM 资产负债管理知识库", title: "资产负债匹配五层框架", desc: "取势·明道·优术·利器·合众，对齐 ALM 监管新规", url: "https://xihongactuary.github.io/alm-kb/" },
        { lib: "投资学备考知识库", title: "久期与收益率曲线", desc: "久期、凸性、利率风险度量", url: "https://xihongactuary.github.io/investment-kb/" }
      ]
    },
    {
      kw: ["保险合同准则", "新保险合同", "25号", "折现率", "内含价值", "IFRS17", "合同服务边际", "CSM", "企业会计准则"],
      items: [
        { lib: "CAS25/IFRS17 新版知识库", title: "IFRS17 三大计量模型", desc: "一般模型、保费分配法、可变费用法", url: "https://xihongactuary.github.io/cas25-kb/" },
        { lib: "CAS25 精读知识库", title: "CAS25 逐条精读", desc: "企业会计准则第25号逐条解读与实务指引", url: "https://xihongactuary.github.io/cas25-guide/" }
      ]
    },
    {
      kw: ["准备金", "评估", "回溯", "风险边际", "未决赔款", "链梯法", "赔付率", "折现"],
      items: [
        { lib: "非寿险责任准备金评估知识库", title: "未决赔款准备金评估方法", desc: "链梯法、赔付率法、损失分布法", url: "https://xihongactuary.github.io/ca-nonlife-kb/" }
      ]
    },
    {
      kw: ["精算规定", "预定利率", "费率", "定价", "现金价值", "发生率", "生命表", "费用分摊", "佣金", "精算报告"],
      items: [
        { lib: "产品精算 AI 助手知识库", title: "产品定价实务", desc: "定价假设、利润测试、在线精算定价实验室", url: "https://xihongactuary.github.io/product-actuary-kb-detailed/" },
        { lib: "科目四（精算模型与数据分析）", title: "精算建模与数据分析", desc: "精算模型、数据方法体系", url: "https://xihongactuary.github.io/ca-am-kb/" }
      ]
    },
    {
      kw: ["财务", "利润", "成本", "资本管理", "会计", "盈余", "分红保险财务"],
      items: [
        { lib: "精算财务管理知识库", title: "精算财务管理", desc: "中国精算师科目六·财务管理核心知识", url: "https://xihongactuary.github.io/ca-fm-kb/" }
      ]
    }
  ];
})();
