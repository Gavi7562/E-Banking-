export default function StatusBadge({ value }) {
  const tone = String(value || "").toLowerCase().replaceAll("_", "-");
  return <span className={`status ${tone}`}>{value}</span>;
}
