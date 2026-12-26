/**
 * 胶片暗房纸感三层背景（纯 CSS GPU 合成，零 Canvas 性能开销）：
 * 1. 低对比度底色（浅色：暖美术馆纸 / 暗色：柔和炭黑）
 * 2. 极柔和的慢呼吸弥散光晕（低饱和石色、雾灰与暖褐光斑）
 * 3. 轻盈 SVG 胶片颗粒纹理（3.5%～4.5% 透明度，赋予打印画册般的触感）
 */
export function EditorialBackdrop() {
  return (
    <div aria-hidden="true" className="editorial-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* 慢呼吸弥散光斑层 */}
      <div className="editorial-orb editorial-orb--a" />
      <div className="editorial-orb editorial-orb--b" />
      <div className="editorial-orb editorial-orb--c" />

      {/* 极细建筑参考线（仅极淡呈现，增强杂志网格秩序感） */}
      <div className="editorial-grid" />

      {/* 模拟胶片 / 未涂布艺术纸的颗粒层 */}
      <div className="editorial-grain" />
    </div>
  );
}
