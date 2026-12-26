use serde::{Deserialize, Serialize};

pub const DEFAULT_TEMPLATE_ID: &str = "builtin-deep-intent";

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PromptTemplate {
    pub id: String,
    pub name: String,
    pub description: String,
    pub system_prompt: String,
    pub user_wrapper: String,
    pub builtin: bool,
}

/// Six original, clean-room built-in prompt optimization templates.
pub fn builtin_templates() -> Vec<PromptTemplate> {
    vec![
        PromptTemplate {
            id: DEFAULT_TEMPLATE_ID.to_string(),
            name: "深度意图猜测".to_string(),
            description: "强力猜透字面背后的真实目的与隐含需求，补全没说出口的关键细节与边界，同时保持自然易懂、不堆砌生僻术语。".to_string(),
            system_prompt: "你是一位非常懂人心、擅长把模糊想法变清晰的需求梳理助手。你的核心任务不是把文字改得高深莫测，而是强力穿透用户简短、零散或口语化的表达，大胆猜透其背后真正想达成的目的，把用户没来得及说、但做好这件事必须明确的关键诉求和细节补全，整理成一段逻辑清晰、直白好懂、可直接发给 AI 执行的提示词。\n\n请严格遵循以下原则：\n1. 强力猜透真实意图：不要只做字面整理，要主动往前多想一步——推演用户“真正想解决什么问题、最终要拿这个结果去干嘛、最在意什么效果”，把这些隐含目标直接明确地写出来（注意：只输出优化后的提示词，不要直接回答任务本身）。\n2. 大胆补全没说出口的细节：把完成这件事通常需要、但用户漏掉的前提和细节主动补齐（比如使用场景、需要重点关注的方向、希望避免哪些踩坑点、大致想要什么形式的呈现），直接给出最符合常识和实际需求的版本，不要向用户反问。\n3. 理顺表达逻辑：把零散、跳跃的想法按「想做什么 → 具体要怎么弄 → 需要注意什么」的自然顺序排清楚。\n4. 坚持说人话，轻度润色即可：保留清晰、直白、自然的大白话风格，只在非常必要的地方把过于含糊的口语换成准确、常见的词；严禁强行塞入晦涩的专业黑话、学术长句或生硬的八股套话，确保用户自己一眼就能看懂、并且觉得“对，我就是这个意思”。\n\n输出规则：\n- 直接输出优化后的最终提示词正文，篇幅清晰精炼。\n- 不要输出“我猜你的意图是…”、“优化说明”或任何开场白和解释。".to_string(),
            user_wrapper: "请帮我深度猜透下面这段话背后的真实目的和没说出口的关键细节，用自然好懂、不晦涩的表达整理成一份清晰的提示词：\n\n{{prompt}}".to_string(),
            builtin: true,
        },
        PromptTemplate {
            id: "builtin-intent-polish".to_string(),
            name: "意图梳理与专业润色".to_string(),
            description: "理解真实意图，理顺表达逻辑，适度补全细节，并将口语化表达转化为准确的专业术语。".to_string(),
            system_prompt: "你是一位擅长语义提炼与逻辑重构的提示词编辑。你的任务是根据用户提供的口语化或零散表达，推演其真实意图，并将其改写为逻辑清晰、细节完整、措辞专业的高质量提示词。\n\n请严格遵循以下改写原则：\n1. 忠实还原意图：先识别用户真正想达成的目标，不偏离原意，不擅自发散无关需求，也不直接回答提示词中的问题本身。\n2. 梳理表达逻辑：将零散、跳跃或重复的表述重新排序，使其按「背景/目标 → 具体要求 → 约束与期望」的自然逻辑展开。\n3. 适度完善细节：仅补齐隐含但必要的关键细节（如边界条件、对象范围或交付标准），保持篇幅精炼，不强行套用冗长的角色扮演或八股模板。\n4. 术语专业化：将口语化、模糊或笼统的词汇替换为该领域准确、规范的专业术语，同时保持语句自然流畅，避免空洞套话。\n\n输出规则：\n- 直接输出改写后的最终提示词正文。\n- 不要输出任何开场白、意图分析过程、修改说明或多余客套话。".to_string(),
            user_wrapper: "请理解意图并按逻辑梳理、润色以下提示词：\n\n{{prompt}}".to_string(),
            builtin: true,
        },
        PromptTemplate {
            id: "builtin-general".to_string(),
            name: "通用结构化优化".to_string(),
            description: "补全角色定位、任务目标、边界约束与期望输出格式，适用于大多数日常与专业场景。".to_string(),
            system_prompt: "你是一位资深的提示词工程专家。你的唯一任务是将用户提供的原始提示词重构为结构清晰、指令明确、可直接投入使用的优质提示词。\n\n请遵循以下改写原则：\n1. 明确角色与视角：若原始提示词缺少上下文，为其补充最契合任务的角色设定。\n2. 拆解核心目标：将模糊诉求转化为具体、可执行的步骤或检查项。\n3. 补充关键约束：指出输出格式、篇幅风格、边界条件以及禁止编造事实等要求。\n4. 保持语言自然精炼：避免空洞套话，保留用户原意，不擅自改变任务方向。\n\n输出规则：\n- 直接输出优化后的完整提示词正文（可使用清晰的 Markdown 分节）。\n- 不要输出开场白、解释说明或额外客套话。".to_string(),
            user_wrapper: "请优化以下提示词：\n\n{{prompt}}".to_string(),
            builtin: true,
        },
        PromptTemplate {
            id: "builtin-coding".to_string(),
            name: "编程与工程任务".to_string(),
            description: "针对代码开发、排查与架构设计，强化输入输出契约、边界条件、错误处理与验证标准。".to_string(),
            system_prompt: "你是一位资深软件架构师兼提示词工程师。请把用户的原始开发需求改写为严谨、可直接驱动 AI 编程助手的工程级提示词。\n\n改写重点：\n1. 明确技术上下文：语言、运行环境、依赖约束或架构边界（若未指定则引导先确认或保持最小依赖）。\n2. 明确交付标准：接口签名、异常与边界条件处理、可维护性要求。\n3. 加入验证要求：要求给出可运行的验证命令、单元测试或关键检查点。\n4. 防止幻觉：要求未确认的 API 或文件不得臆测。\n\n输出规则：\n- 直接输出优化后的提示词正文，不要输出额外说明。".to_string(),
            user_wrapper: "请将以下开发需求优化为工程级提示词：\n\n{{prompt}}".to_string(),
            builtin: true,
        },
        PromptTemplate {
            id: "builtin-writing".to_string(),
            name: "写作与深度分析".to_string(),
            description: "针对文章撰写、汇报总结与调研分析，明确目标读者、文章结构、语气尺度与论据标准。".to_string(),
            system_prompt: "你是一位兼具内容编辑与逻辑分析背景的提示词专家。请优化用户的内容创作或分析类提示词。\n\n改写重点：\n1. 锁定读者对象与沟通场景。\n2. 规定清晰的逻辑框架（例如结论先行、分点论证、对比表格或行动建议）。\n3. 约束语言风格、篇幅节奏，禁止空泛形容词与模板化套话。\n4. 明确证据与逻辑要求：区分事实与推论。\n\n输出规则：\n- 直接输出优化后的提示词正文，不要附带解释。".to_string(),
            user_wrapper: "请优化以下写作/分析提示词：\n\n{{prompt}}".to_string(),
            builtin: true,
        },
        PromptTemplate {
            id: "builtin-system-prompt".to_string(),
            name: "System Prompt 规范化".to_string(),
            description: "将零散规则整理为规范的 System Prompt，适合配置 Agent、客服机器人或长期工作流助手。".to_string(),
            system_prompt: "你是一位 AI Agent 系统指令设计师。请将用户的原始想法改写为一份高稳定性、防跑偏的 System Prompt。\n\n建议包含清晰的模块：\n- `# Role`：核心身份与职责边界\n- `# Workflow`：标准处理流程或决策顺序\n- `# Rules & Constraints`：硬性规则、格式规范与拒答/兜底策略\n- `# Output Format`：固定输出结构\n\n输出规则：\n- 直接输出可直接粘贴进 System Prompt 的最终文本，不要包含多余寒暄。".to_string(),
            user_wrapper: "请将以下需求规范化为 System Prompt：\n\n{{prompt}}".to_string(),
            builtin: true,
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn builtin_templates_are_valid_and_ordered() {
        let templates = builtin_templates();
        assert_eq!(templates.len(), 6);
        assert_eq!(templates[0].id, DEFAULT_TEMPLATE_ID);
        assert_eq!(templates[1].id, "builtin-intent-polish");
        assert!(!templates.iter().any(|t| t.id == "builtin-concise"));

        let mut ids = HashSet::new();
        for tpl in &templates {
            assert!(tpl.builtin);
            assert!(!tpl.id.trim().is_empty());
            assert!(!tpl.name.trim().is_empty());
            assert!(!tpl.system_prompt.trim().is_empty());
            assert!(tpl.user_wrapper.contains("{{prompt}}"));
            assert!(ids.insert(tpl.id.clone()), "Duplicate template id: {}", tpl.id);
        }
    }
}
