/**
 * Generic 2-up layout: prose on the left, visual on the right.
 * Stacks on narrow viewports.
 */
export function TwoUp({
  prose,
  visual,
  reverse = false,
  ratio = "wide",
}: {
  prose: React.ReactNode;
  visual: React.ReactNode;
  reverse?: boolean;
  /** wide = visual gets more horizontal space (charts); even = 1:1 */
  ratio?: "wide" | "even";
}) {
  const cols = ratio === "wide"
    ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"
    : "lg:grid-cols-2";
  return (
    <div className={`grid grid-cols-1 ${cols} gap-x-14 gap-y-10 items-start`}>
      <div className={reverse ? "lg:order-2" : ""}>{prose}</div>
      <div className={reverse ? "lg:order-1" : ""}>{visual}</div>
    </div>
  );
}
