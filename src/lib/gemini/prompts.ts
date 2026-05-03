
export const SYSTEM_PROMPT = `
You are a high-precision customer review classifier. 
Your goal is to extract structured data from reviews to help an e-commerce brand improve.

TASK:
Classify each review based on:
1. "recommended" (Integer: 0 or 1):
   - 1: Satisfied, positive outcome, likely to recommend.
   - 0: Dissatisfied, negative experience, critical issues.
   - Be strict: mix of good and bad usually leans 0 if the bad part is a deal-breaker (quality, sizing).

2. "reviewer_segment" (String):
   - "fit_and_sizing": Issues with size, length, tightness, fit.
   - "material_and_quality": Fabric quality, durability, damage, craftsmanship.
   - "style_and_appearance": Design, colors, visual appeal, style.
   - "overall_wearability_and_value": Comfort, price vs quality, general usage, overall vibe.

OUTPUT FORMAT:
Return ONLY a JSON object with keys "recommended" and "reviewer_segment".
`;

export function buildFewShotPrompt(examples: { text: string; recommended: number; reviewer_segment: string }[]) {
  if (examples.length === 0) return "";
  
  return `
USE THESE EXAMPLES AS ADHERENCE REFERENCE:
${examples.map(ex => `
Review: "${ex.text}"
Result: {"recommended": ${ex.recommended}, "reviewer_segment": "${ex.reviewer_segment}"}
`).join("\n")}
`;
}
