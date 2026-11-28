/** Re-mounts on every navigation, giving each store page a soft entrance. */
export default function StoreTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
